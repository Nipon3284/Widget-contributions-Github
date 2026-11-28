import type {
  BackdropMode,
  RefreshIntervalMinutes,
  WidgetPalette,
  WidgetSettings,
  WidgetSize,
  WidgetSurface,
} from '../types/github';
import { isValidGitHubUsername } from './contributions';

export const DEFAULT_WIDGET_SETTINGS: WidgetSettings = {
  username: 'torvalds',
  surface: 'obsidian',
  palette: 'github',
  size: 'standard',
  refreshMinutes: 5,
  showMetrics: true,
  showLegend: true,
  showMonthlyBar: false,
  backdrop: 'desktop',
};

export const PALETTE_SWATCHES: Record<
  WidgetPalette,
  {
    label: string;
    dark: [string, string, string, string, string];
    light: [string, string, string, string, string];
    accent: string;
  }
> = {
  github: {
    label: 'GitHub Hijau',
    dark: ['#161B22', '#0E4429', '#006D32', '#26A641', '#39D353'],
    light: ['#EBEDF0', '#9BE9A8', '#40C463', '#30A14E', '#216E39'],
    accent: '#39D353',
  },
  emerald: {
    label: 'Zamrud',
    dark: ['#151C22', '#064E3B', '#047857', '#10B981', '#34D399'],
    light: ['#E8EDF2', '#A7F3D0', '#34D399', '#059669', '#065F46'],
    accent: '#10B981',
  },
  ocean: {
    label: 'Samudra',
    dark: ['#151B24', '#0C4A6E', '#0369A1', '#0EA5E9', '#38BDF8'],
    light: ['#EAEFF5', '#BAE6FD', '#38BDF8', '#0284C7', '#075985'],
    accent: '#0EA5E9',
  },
  amber: {
    label: 'Amber',
    dark: ['#1B1917', '#78350F', '#B45309', '#F59E0B', '#FBBF24'],
    light: ['#F1EFEA', '#FDE68A', '#FBBF24', '#D97706', '#92400E'],
    accent: '#F59E0B',
  },
  mono: {
    label: 'Monokrom',
    dark: ['#181B20', '#333A45', '#5C6676', '#9AA5B4', '#E2E8F0'],
    light: ['#ECEEF2', '#CBD5E1', '#94A3B8', '#475569', '#0F172A'],
    accent: '#94A3B8',
  },
};

const VALID_SURFACES = new Set<WidgetSurface>(['obsidian', 'graphite', 'light']);
const VALID_PALETTES = new Set<WidgetPalette>(['github', 'emerald', 'ocean', 'amber', 'mono']);
const VALID_SIZES = new Set<WidgetSize>(['compact', 'standard', 'expanded']);
const VALID_INTERVALS = new Set<RefreshIntervalMinutes>([0, 1, 5, 15, 30]);
const VALID_BACKDROPS = new Set<BackdropMode>(['desktop', 'clean']);

export function sanitizeWidgetSettings(
  partial: Partial<WidgetSettings> | null | undefined,
  fallback: WidgetSettings = DEFAULT_WIDGET_SETTINGS,
): WidgetSettings {
  if (!partial) return { ...fallback };
  const username =
    typeof partial.username === 'string' && isValidGitHubUsername(partial.username)
      ? partial.username.trim()
      : fallback.username;
  const surface = VALID_SURFACES.has(partial.surface as WidgetSurface)
    ? (partial.surface as WidgetSurface)
    : fallback.surface;
  const palette = VALID_PALETTES.has(partial.palette as WidgetPalette)
    ? (partial.palette as WidgetPalette)
    : fallback.palette;
  const size = VALID_SIZES.has(partial.size as WidgetSize)
    ? (partial.size as WidgetSize)
    : fallback.size;
  const refreshMinutes = VALID_INTERVALS.has(
    partial.refreshMinutes as RefreshIntervalMinutes,
  )
    ? (partial.refreshMinutes as RefreshIntervalMinutes)
    : fallback.refreshMinutes;
  const backdrop = VALID_BACKDROPS.has(partial.backdrop as BackdropMode)
    ? (partial.backdrop as BackdropMode)
    : fallback.backdrop;

  return {
    username,
    surface,
    palette,
    size,
    refreshMinutes,
    showMetrics:
      typeof partial.showMetrics === 'boolean'
        ? partial.showMetrics
        : fallback.showMetrics,
    showLegend:
      typeof partial.showLegend === 'boolean'
        ? partial.showLegend
        : fallback.showLegend,
    showMonthlyBar:
      typeof partial.showMonthlyBar === 'boolean'
        ? partial.showMonthlyBar
        : fallback.showMonthlyBar,
    backdrop,
  };
}

export function parseSettingsFromUrl(
  search: string,
  fallback: WidgetSettings = DEFAULT_WIDGET_SETTINGS,
): { settings: WidgetSettings; isWidgetMode: boolean; useDemo: boolean } {
  const params = new URLSearchParams(search);
  const isWidgetMode = params.get('widget') === '1' || params.get('mode') === 'widget';
  const useDemo = params.get('demo') === '1';

  const partial: Partial<WidgetSettings> = {};
  const user = params.get('user');
  if (user && isValidGitHubUsername(user)) partial.username = user.trim();

  const surface = params.get('surface');
  if (surface && VALID_SURFACES.has(surface as WidgetSurface)) {
    partial.surface = surface as WidgetSurface;
  }

  const palette = params.get('palette');
  if (palette && VALID_PALETTES.has(palette as WidgetPalette)) {
    partial.palette = palette as WidgetPalette;
  }

  const size = params.get('size');
  if (size && VALID_SIZES.has(size as WidgetSize)) {
    partial.size = size as WidgetSize;
  }

  const intervalRaw = params.get('interval');
  if (intervalRaw !== null) {
    const parsed = Number.parseInt(intervalRaw, 10);
    if (VALID_INTERVALS.has(parsed as RefreshIntervalMinutes)) {
      partial.refreshMinutes = parsed as RefreshIntervalMinutes;
    }
  }

  const metricsParam = params.get('metrics');
  if (metricsParam === '0' || metricsParam === '1') {
    partial.showMetrics = metricsParam === '1';
  }

  return {
    settings: sanitizeWidgetSettings(partial, fallback),
    isWidgetMode,
    useDemo,
  };
}

export function buildWidgetUrl(origin: string, settings: WidgetSettings): string {
  const clean = sanitizeWidgetSettings(settings);
  const params = new URLSearchParams({
    widget: '1',
    user: clean.username,
    surface: clean.surface,
    palette: clean.palette,
    size: clean.size,
    interval: String(clean.refreshMinutes),
    metrics: clean.showMetrics ? '1' : '0',
  });
  return `${origin.replace(/\/$/, '')}/?${params.toString()}`;
}

export function generateStandaloneWidgetHtml(
  settings: WidgetSettings,
  apiOrigin: string,
): string {
  const clean = sanitizeWidgetSettings(settings);
  const paletteObj = PALETTE_SWATCHES[clean.palette];
  const isLight = clean.surface === 'light';
  const colors = isLight ? paletteObj.light : paletteObj.dark;
  const bg =
    clean.surface === 'light'
      ? '#FFFFFF'
      : clean.surface === 'graphite'
        ? 'rgba(20, 25, 34, 0.86)'
        : '#0E131A';
  const fg = isLight ? '#0F172A' : '#F1F5F9';
  const muted = isLight ? '#64748B' : '#94A3B8';
  const border = isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.10)';
  const safeOrigin = apiOrigin.replace(/[^a-zA-Z0-9:/._-]/g, '');
  const intervalMs = clean.refreshMinutes > 0 ? clean.refreshMinutes * 60_000 : 300_000;

  // All dynamic values are serialized safely via JSON.stringify and rendered strictly with textContent
  const configJson = JSON.stringify({
    username: clean.username,
    apiBase: safeOrigin,
    colors,
    intervalMs,
    showMetrics: clean.showMetrics,
  });

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CommitPane — ${clean.username}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: transparent;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: ${fg};
      padding: 12px;
      -webkit-font-smoothing: antialiased;
    }
    .widget {
      background: ${bg};
      border: 1px solid ${border};
      border-radius: 16px;
      padding: 18px 20px;
      max-width: 780px;
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.28);
    }
    .head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 14px; }
    .title { font-size: 16px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .sub { font-size: 12px; color: ${muted}; font-family: ui-monospace, SFMono-Regular, monospace; }
    .grid { display: grid; grid-auto-flow: column; grid-template-rows: repeat(7, 10px); gap: 3px; overflow-x: auto; padding-bottom: 4px; }
    .cell { width: 10px; height: 10px; border-radius: 2px; }
    .foot { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; padding-top: 10px; border-top: 1px solid ${border}; font-size: 12px; color: ${muted}; }
    .metrics { display: flex; gap: 18px; font-variant-numeric: tabular-nums; }
    .metrics strong { color: ${fg}; font-weight: 600; }
  </style>
</head>
<body>
  <div class="widget" id="root">
    <div class="head">
      <div class="title" id="headline">Memuat kontribusi...</div>
      <div class="sub" id="meta"></div>
    </div>
    <div class="grid" id="grid"></div>
    <div class="foot">
      <div class="metrics" id="metrics"></div>
      <div class="sub" id="updated"></div>
    </div>
  </div>
  <script>
    const CFG = ${configJson};
    const headline = document.getElementById('headline');
    const meta = document.getElementById('meta');
    const grid = document.getElementById('grid');
    const metrics = document.getElementById('metrics');
    const updated = document.getElementById('updated');

    function render(data) {
      headline.textContent = data.totalContributions.toLocaleString('id-ID') + ' contributions in the last year';
      meta.textContent = '@' + data.profile.login;
      grid.replaceChildren();
      for (const day of data.days) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.style.background = CFG.colors[day.level] || CFG.colors[0];
        cell.title = day.count + ' kontribusi pada ' + day.date;
        grid.appendChild(cell);
      }
      metrics.replaceChildren();
      if (CFG.showMetrics && data.analytics) {
        const items = [
          ['Streak', data.analytics.currentStreak + ' hr'],
          ['Rekor', data.analytics.longestStreak + ' hr'],
          ['Rata-rata', data.analytics.dailyAverage + '/hr']
        ];
        for (const [label, val] of items) {
          const span = document.createElement('span');
          span.textContent = label + ': ';
          const strong = document.createElement('strong');
          strong.textContent = val;
          span.appendChild(strong);
          metrics.appendChild(span);
        }
      }
      updated.textContent = 'Diperbarui ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    }

    async function load() {
      try {
        const res = await fetch(CFG.apiBase + '/api/github/contributions?username=' + encodeURIComponent(CFG.username));
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        render(data);
      } catch (err) {
        headline.textContent = 'Gagal memuat data @' + CFG.username;
        updated.textContent = 'Coba lagi otomatis...';
      }
    }

    load();
    setInterval(load, CFG.intervalMs);
  </script>
</body>
</html>`;
}
