import type {
  ContributionAnalytics,
  ContributionDay,
  ContributionLevel,
  ContributionsResponse,
  ContributionWeek,
  MonthlyTotal,
  WeekdayTotal,
} from '../types/github';

const GITHUB_USERNAME_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

export const MONTH_LABELS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const WEEKDAY_META_ID = [
  { label: 'Minggu', shortLabel: 'Min' },
  { label: 'Senin', shortLabel: 'Sen' },
  { label: 'Selasa', shortLabel: 'Sel' },
  { label: 'Rabu', shortLabel: 'Rab' },
  { label: 'Kamis', shortLabel: 'Kam' },
  { label: 'Jumat', shortLabel: 'Jum' },
  { label: 'Sabtu', shortLabel: 'Sab' },
] as const;

export function isValidGitHubUsername(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 39) return false;
  if (trimmed.includes('--')) return false;
  return GITHUB_USERNAME_REGEX.test(trimmed);
}

export function sanitizeAvatarUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'avatars.githubusercontent.com' ||
        parsed.hostname === 'github.com')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function clampLevel(raw: number): ContributionLevel {
  if (raw <= 0 || Number.isNaN(raw)) return 0;
  if (raw === 1) return 1;
  if (raw === 2) return 2;
  if (raw === 3) return 3;
  return 4;
}

function parseTooltipCount(text: string): number {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (/^no\s+contributions/i.test(cleaned)) {
    return 0;
  }
  const match = cleaned.match(/^([\d,]+)\s+contribution/i);
  if (match) {
    return Number.parseInt(match[1].replace(/,/g, ''), 10) || 0;
  }
  return 0;
}

export interface ParsedContributions {
  totalContributions: number;
  days: ContributionDay[];
}

export function parseGitHubContributionsHtml(html: string): ParsedContributions {
  // 1. Parse <tool-tip ... for="id">count contributions on ...</tool-tip>
  const tooltipCounts = new Map<string, number>();
  const tooltipRegex = /<tool-tip\b([^>]*)>([\s\S]*?)<\/tool-tip>/gi;
  let tipMatch: RegExpExecArray | null;
  while ((tipMatch = tooltipRegex.exec(html)) !== null) {
    const attrs = tipMatch[1];
    const body = tipMatch[2];
    const forMatch = attrs.match(/\bfor=["']([^"']+)["']/i);
    if (forMatch) {
      tooltipCounts.set(forMatch[1], parseTooltipCount(body));
    }
  }

  // 2. Parse <td ... data-date="YYYY-MM-DD" ...>
  const daysByDate = new Map<string, ContributionDay>();
  const tdRegex = /<td\b([^>]*\bdata-date=["']\d{4}-\d{2}-\d{2}["'][^>]*)>/gi;
  let tdMatch: RegExpExecArray | null;
  while ((tdMatch = tdRegex.exec(html)) !== null) {
    const attrs = tdMatch[1];
    const dateMatch = attrs.match(/\bdata-date=["'](\d{4}-\d{2}-\d{2})["']/i);
    if (!dateMatch) continue;
    const date = dateMatch[1];

    const levelMatch = attrs.match(/\bdata-level=["'](\d)["']/i);
    const level = clampLevel(levelMatch ? Number.parseInt(levelMatch[1], 10) : 0);

    const idMatch = attrs.match(/\bid=["']([^"']+)["']/i);
    const countAttrMatch = attrs.match(/\bdata-count=["'](\d+)["']/i);

    let count = 0;
    if (idMatch && tooltipCounts.has(idMatch[1])) {
      count = tooltipCounts.get(idMatch[1]) ?? 0;
    } else if (countAttrMatch) {
      count = Number.parseInt(countAttrMatch[1], 10) || 0;
    } else if (level > 0) {
      // Fallback estimate only if neither tooltip nor data-count exists
      count = level === 1 ? 1 : level === 2 ? 4 : level === 3 ? 8 : 14;
    }

    daysByDate.set(date, { date, count, level });
  }

  const days = Array.from(daysByDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  // 3. Parse header total ("1,428 contributions in the last year")
  let totalContributions = days.reduce((sum, d) => sum + d.count, 0);
  const headingMatch = html.match(
    /([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i,
  );
  if (headingMatch) {
    const parsedHeader = Number.parseInt(headingMatch[1].replace(/,/g, ''), 10);
    if (!Number.isNaN(parsedHeader) && parsedHeader >= 0) {
      totalContributions = parsedHeader;
    }
  }

  return { totalContributions, days };
}

function parseIsoUtc(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function groupDaysIntoWeeks(days: ContributionDay[]): ContributionWeek[] {
  if (days.length === 0) return [];
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const weeks: ContributionWeek[] = [];
  let currentWeek: (ContributionDay | null)[] = Array(7).fill(null);

  for (const day of sorted) {
    const dow = parseIsoUtc(day.date).getUTCDay(); // 0=Sun..6=Sat
    if (dow === 0 && currentWeek.some((cell) => cell !== null)) {
      weeks.push({ days: currentWeek });
      currentWeek = Array(7).fill(null);
    }
    currentWeek[dow] = day;
  }
  if (currentWeek.some((cell) => cell !== null)) {
    weeks.push({ days: currentWeek });
  }

  // Assign month labels whenever a week contains the 1st of a month (or for the first week)
  let lastLabeledMonth = -1;
  for (let i = 0; i < weeks.length; i++) {
    const firstValidDay = weeks[i].days.find((d) => d !== null);
    if (!firstValidDay) continue;

    // Check if any day in this week is day 1..7 of a new month
    const monthStartDay = weeks[i].days.find((d) => {
      if (!d) return false;
      const dayOfMonth = Number.parseInt(d.date.slice(8, 10), 10);
      return dayOfMonth === 1;
    });

    const targetDay = monthStartDay ?? (i === 0 ? firstValidDay : null);
    if (targetDay) {
      const monthIdx = Number.parseInt(targetDay.date.slice(5, 7), 10) - 1;
      if (monthIdx >= 0 && monthIdx < 12 && monthIdx !== lastLabeledMonth) {
        // Avoid crowding label on the very first week if the next week starts a new month
        if (i === 0 && weeks.length > 1) {
          const nextHasFirst = weeks[1].days.some(
            (d) => d && Number.parseInt(d.date.slice(8, 10), 10) === 1,
          );
          if (nextHasFirst) continue;
        }
        weeks[i].monthLabel = MONTH_LABELS_ID[monthIdx];
        lastLabeledMonth = monthIdx;
      }
    }
  }

  return weeks;
}

export function computeContributionAnalytics(
  days: ContributionDay[],
  totalOverride?: number,
): ContributionAnalytics {
  if (days.length === 0) {
    return {
      totalContributions: totalOverride ?? 0,
      currentStreak: 0,
      longestStreak: 0,
      bestDay: null,
      dailyAverage: 0,
      activeDays: 0,
      totalDays: 0,
      activeRate: 0,
      todayCount: 0,
      last7DaysTotal: 0,
      monthlyTotals: [],
      weekdayTotals: WEEKDAY_META_ID.map((m, idx) => ({
        dayIndex: idx,
        label: m.label,
        shortLabel: m.shortLabel,
        total: 0,
        average: 0,
      })),
    };
  }

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let summed = 0;
  let activeDays = 0;
  let longestStreak = 0;
  let runningStreak = 0;
  let bestDay: ContributionDay | null = null;

  const monthlyMap = new Map<string, number>();
  const weekdaySum = Array<number>(7).fill(0);
  const weekdayCount = Array<number>(7).fill(0);

  for (const day of sorted) {
    summed += day.count;
    if (day.count > 0) {
      activeDays += 1;
      runningStreak += 1;
      if (runningStreak > longestStreak) {
        longestStreak = runningStreak;
      }
      if (!bestDay || day.count > bestDay.count) {
        bestDay = day;
      }
    } else {
      runningStreak = 0;
    }

    const monthKey = day.date.slice(0, 7);
    monthlyMap.set(monthKey, (monthlyMap.get(monthKey) ?? 0) + day.count);

    const dow = parseIsoUtc(day.date).getUTCDay();
    weekdaySum[dow] += day.count;
    weekdayCount[dow] += 1;
  }

  // Current streak: count backwards from the most recent day.
  // If today has 0 contributions so far, check from yesterday so an ongoing streak isn't broken mid-day.
  let currentStreak = 0;
  let idx = sorted.length - 1;
  if (idx >= 0 && sorted[idx].count === 0) {
    idx -= 1;
  }
  while (idx >= 0 && sorted[idx].count > 0) {
    currentStreak += 1;
    idx -= 1;
  }

  const todayCount = sorted[sorted.length - 1]?.count ?? 0;
  const last7 = sorted.slice(-7);
  const last7DaysTotal = last7.reduce((acc, d) => acc + d.count, 0);

  const totalContributions =
    typeof totalOverride === 'number' && totalOverride >= 0 ? totalOverride : summed;

  const monthlyTotals: MonthlyTotal[] = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([key, total]) => {
      const mIdx = Number.parseInt(key.slice(5, 7), 10) - 1;
      return {
        key,
        label: MONTH_LABELS_ID[mIdx] ?? key.slice(5, 7),
        total,
      };
    });

  const weekdayTotals: WeekdayTotal[] = WEEKDAY_META_ID.map((meta, dayIndex) => ({
    dayIndex,
    label: meta.label,
    shortLabel: meta.shortLabel,
    total: weekdaySum[dayIndex],
    average:
      weekdayCount[dayIndex] > 0
        ? Number((weekdaySum[dayIndex] / weekdayCount[dayIndex]).toFixed(1))
        : 0,
  }));

  const totalDays = sorted.length;
  const dailyAverage =
    totalDays > 0 ? Number((totalContributions / totalDays).toFixed(1)) : 0;
  const activeRate =
    totalDays > 0 ? Math.round((activeDays / totalDays) * 100) : 0;

  return {
    totalContributions,
    currentStreak,
    longestStreak,
    bestDay,
    dailyAverage,
    activeDays,
    totalDays,
    activeRate,
    todayCount,
    last7DaysTotal,
    monthlyTotals,
    weekdayTotals,
  };
}

export function formatIndonesianDate(isoDate: string): string {
  const d = parseIsoUtc(isoDate);
  const day = d.getUTCDate();
  const month = MONTH_LABELS_ID[d.getUTCMonth()] ?? '';
  const year = d.getUTCFullYear();
  const weekday = WEEKDAY_META_ID[d.getUTCDay()]?.shortLabel ?? '';
  return `${weekday}, ${day} ${month} ${year}`;
}

export function generateSampleContributionData(
  username: string,
  endDateIso?: string,
): ContributionsResponse {
  const safeName = isValidGitHubUsername(username) ? username.trim() : 'octocat';
  let seed = 2166136261;
  for (let i = 0; i < safeName.length; i++) {
    seed ^= safeName.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const nextRand = () => {
    seed += 0x6d2b79f5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const end = endDateIso ? parseIsoUtc(endDateIso) : new Date();
  const endUtc = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()),
  );
  const days: ContributionDay[] = [];

  for (let offset = 364; offset >= 0; offset--) {
    const dt = new Date(endUtc.getTime() - offset * 86_400_000);
    const iso = dt.toISOString().slice(0, 10);
    const dow = dt.getUTCDay();
    const isWeekend = dow === 0 || dow === 6;
    const r = nextRand();

    let count = 0;
    const activeProb = isWeekend ? 0.36 : 0.78;
    if (r < activeProb || offset < 6) {
      const intensity = nextRand();
      if (intensity > 0.9) count = 12 + Math.floor(nextRand() * 9);
      else if (intensity > 0.68) count = 6 + Math.floor(nextRand() * 6);
      else if (intensity > 0.35) count = 3 + Math.floor(nextRand() * 4);
      else count = 1 + Math.floor(nextRand() * 2);
    }

    const level: ContributionLevel =
      count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 10 ? 3 : 4;
    days.push({ date: iso, count, level });
  }

  const analytics = computeContributionAnalytics(days);

  return {
    profile: {
      login: safeName,
      name: `${safeName} (Contoh Offline)`,
      avatarUrl: null,
      bio: 'Pratinjau offline saat GitHub tidak dapat dijangkau.',
      publicRepos: 24,
      followers: 128,
      profileUrl: `https://github.com/${encodeURIComponent(safeName)}`,
    },
    totalContributions: analytics.totalContributions,
    days,
    analytics,
    fetchedAt: new Date().toISOString(),
    source: 'sample',
  };
}
