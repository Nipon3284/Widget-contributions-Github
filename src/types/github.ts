export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export interface ContributionDay {
  date: string; // YYYY-MM-DD
  count: number;
  level: ContributionLevel;
}

export interface ContributionWeek {
  days: (ContributionDay | null)[]; // length 7, index 0 = Sunday ... 6 = Saturday
  monthLabel?: string;
}

export interface MonthlyTotal {
  key: string; // YYYY-MM
  label: string; // Short Indonesian month e.g. "Jan"
  total: number;
}

export interface WeekdayTotal {
  dayIndex: number; // 0 = Sun ... 6 = Sat
  label: string;
  shortLabel: string;
  total: number;
  average: number;
}

export interface ContributionAnalytics {
  totalContributions: number;
  currentStreak: number;
  longestStreak: number;
  bestDay: ContributionDay | null;
  dailyAverage: number;
  activeDays: number;
  totalDays: number;
  activeRate: number;
  todayCount: number;
  last7DaysTotal: number;
  monthlyTotals: MonthlyTotal[];
  weekdayTotals: WeekdayTotal[];
}

export interface GitHubUserProfile {
  login: string;
  name: string | null;
  avatarUrl: string | null;
  bio: string | null;
  publicRepos: number | null;
  followers: number | null;
  profileUrl: string;
}

export interface ContributionsResponse {
  profile: GitHubUserProfile;
  totalContributions: number;
  days: ContributionDay[];
  analytics: ContributionAnalytics;
  fetchedAt: string;
  source: 'live' | 'sample';
  cached?: boolean;
}

export type WidgetSurface = 'obsidian' | 'graphite' | 'light';
export type WidgetPalette = 'github' | 'emerald' | 'ocean' | 'amber' | 'mono';
export type WidgetSize = 'compact' | 'standard' | 'expanded';
export type RefreshIntervalMinutes = 0 | 1 | 5 | 15 | 30;
export type BackdropMode = 'desktop' | 'clean';

export interface WidgetSettings {
  username: string;
  surface: WidgetSurface;
  palette: WidgetPalette;
  size: WidgetSize;
  refreshMinutes: RefreshIntervalMinutes;
  showMetrics: boolean;
  showLegend: boolean;
  showMonthlyBar: boolean;
  backdrop: BackdropMode;
}
