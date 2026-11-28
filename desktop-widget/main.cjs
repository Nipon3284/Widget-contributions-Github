const { app, BrowserWindow, ipcMain, Menu, screen, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const GITHUB_USERNAME_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const VALID_SURFACES = new Set(['obsidian', 'graphite', 'light']);
const VALID_PALETTES = new Set(['github', 'emerald', 'ocean', 'amber', 'mono']);
const VALID_INTERVALS = new Set([0, 1, 5, 15, 30]);

const DEFAULT_CONFIG = {
  username: 'torvalds',
  surface: 'obsidian',
  palette: 'github',
  refreshMinutes: 5,
  alwaysOnTop: false,
  x: null,
  y: null,
};

let mainWindow = null;
let currentConfig = { ...DEFAULT_CONFIG };

function getConfigPath() {
  return path.join(app.getPath('userData'), 'commitpane-widget-config.json');
}

function isValidUsername(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed || trimmed.length > 39 || trimmed.includes('--')) return false;
  return GITHUB_USERNAME_REGEX.test(trimmed);
}

function sanitizeAvatarUrl(url) {
  if (typeof url !== 'string') return null;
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

function sanitizeConfig(raw, fallback = DEFAULT_CONFIG) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    username: isValidUsername(src.username) ? src.username.trim() : fallback.username,
    surface: VALID_SURFACES.has(src.surface) ? src.surface : fallback.surface,
    palette: VALID_PALETTES.has(src.palette) ? src.palette : fallback.palette,
    refreshMinutes: VALID_INTERVALS.has(src.refreshMinutes)
      ? src.refreshMinutes
      : fallback.refreshMinutes,
    alwaysOnTop:
      typeof src.alwaysOnTop === 'boolean' ? src.alwaysOnTop : fallback.alwaysOnTop,
    x: typeof src.x === 'number' && Number.isFinite(src.x) ? Math.round(src.x) : fallback.x,
    y: typeof src.y === 'number' && Number.isFinite(src.y) ? Math.round(src.y) : fallback.y,
  };
}

function loadConfig() {
  try {
    const file = getConfigPath();
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      currentConfig = sanitizeConfig(parsed, DEFAULT_CONFIG);
    }
  } catch {
    currentConfig = { ...DEFAULT_CONFIG };
  }
}

function persistConfig(patch) {
  currentConfig = sanitizeConfig({ ...currentConfig, ...patch }, currentConfig);
  try {
    fs.writeFileSync(
      getConfigPath(),
      JSON.stringify(currentConfig, null, 2),
      'utf8',
    );
  } catch {
    // Ignore write failures
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setAlwaysOnTop(currentConfig.alwaysOnTop, 'floating');
    mainWindow.webContents.send('widget:config-updated', currentConfig);
  }
  return currentConfig;
}

function parseTooltipCount(text) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (/^no\s+contributions/i.test(cleaned)) return 0;
  const match = cleaned.match(/^([\d,]+)\s+contribution/i);
  return match ? Number.parseInt(match[1].replace(/,/g, ''), 10) || 0 : 0;
}

function parseGitHubHtml(html) {
  const tooltipCounts = new Map();
  const tooltipRegex = /<tool-tip\b([^>]*)>([\s\S]*?)<\/tool-tip>/gi;
  let tipMatch;
  while ((tipMatch = tooltipRegex.exec(html)) !== null) {
    const forMatch = tipMatch[1].match(/\bfor=["']([^"']+)["']/i);
    if (forMatch) {
      tooltipCounts.set(forMatch[1], parseTooltipCount(tipMatch[2]));
    }
  }

  const daysByDate = new Map();
  const tdRegex = /<td\b([^>]*\bdata-date=["']\d{4}-\d{2}-\d{2}["'][^>]*)>/gi;
  let tdMatch;
  while ((tdMatch = tdRegex.exec(html)) !== null) {
    const attrs = tdMatch[1];
    const dateMatch = attrs.match(/\bdata-date=["'](\d{4}-\d{2}-\d{2})["']/i);
    if (!dateMatch) continue;
    const date = dateMatch[1];
    const levelMatch = attrs.match(/\bdata-level=["'](\d)["']/i);
    const level = Math.min(4, Math.max(0, Number.parseInt(levelMatch?.[1] || '0', 10) || 0));
    const idMatch = attrs.match(/\bid=["']([^"']+)["']/i);
    const countAttrMatch = attrs.match(/\bdata-count=["'](\d+)["']/i);

    let count = 0;
    if (idMatch && tooltipCounts.has(idMatch[1])) {
      count = tooltipCounts.get(idMatch[1]) || 0;
    } else if (countAttrMatch) {
      count = Number.parseInt(countAttrMatch[1], 10) || 0;
    } else if (level > 0) {
      count = level === 1 ? 1 : level === 2 ? 4 : level === 3 ? 8 : 14;
    }
    daysByDate.set(date, { date, count, level });
  }

  const days = Array.from(daysByDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  let totalContributions = days.reduce((s, d) => s + d.count, 0);
  const headingMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i);
  if (headingMatch) {
    const parsedHeader = Number.parseInt(headingMatch[1].replace(/,/g, ''), 10);
    if (!Number.isNaN(parsedHeader) && parsedHeader >= 0) {
      totalContributions = parsedHeader;
    }
  }

  // Streaks & stats
  let longestStreak = 0;
  let running = 0;
  let bestDay = null;
  for (const d of days) {
    if (d.count > 0) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
      if (!bestDay || d.count > bestDay.count) bestDay = d;
    } else {
      running = 0;
    }
  }

  let currentStreak = 0;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) idx -= 1;
  while (idx >= 0 && days[idx].count > 0) {
    currentStreak += 1;
    idx -= 1;
  }

  const dailyAverage =
    days.length > 0 ? Number((totalContributions / days.length).toFixed(1)) : 0;

  return {
    totalContributions,
    days,
    analytics: { currentStreak, longestStreak, bestDay, dailyAverage },
  };
}

async function fetchWithTimeout(url, headers, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGitHubContributions(rawUsername) {
  if (!isValidUsername(rawUsername)) {
    throw new Error('Username GitHub tidak valid.');
  }
  const username = rawUsername.trim();
  const encoded = encodeURIComponent(username);
  const [contribRes, profileRes] = await Promise.all([
    fetchWithTimeout(`https://github.com/users/${encoded}/contributions`, {
      Accept: 'text/html',
      'User-Agent': 'CommitPane-Desktop-Widget/1.0',
      'X-Requested-With': 'XMLHttpRequest',
    }),
    fetchWithTimeout(`https://api.github.com/users/${encoded}`, {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'CommitPane-Desktop-Widget/1.0',
    }).catch(() => null),
  ]);

  if (contribRes.status === 404) {
    throw new Error(`Akun GitHub "@${username}" tidak ditemukan.`);
  }
  if (!contribRes.ok) {
    throw new Error(`GitHub mengembalikan status ${contribRes.status}.`);
  }

  const html = await contribRes.text();
  const parsed = parseGitHubHtml(html);
  if (parsed.days.length === 0) {
    throw new Error('Grafik kontribusi tidak tersedia untuk akun ini.');
  }

  let profile = { login: username, name: null, avatarUrl: null };
  if (profileRes && profileRes.ok) {
    try {
      const json = await profileRes.json();
      profile = {
        login: isValidUsername(json.login) ? json.login : username,
        name: typeof json.name === 'string' ? json.name : null,
        avatarUrl: sanitizeAvatarUrl(json.avatar_url),
      };
    } catch {
      // keep fallback
    }
  }

  return {
    profile,
    totalContributions: parsed.totalContributions,
    days: parsed.days,
    analytics: parsed.analytics,
    fetchedAt: new Date().toISOString(),
  };
}

function showContextMenu() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const menu = Menu.buildFromTemplate([
    {
      label: 'Perbarui Sekarang',
      click: () => mainWindow.webContents.send('widget:trigger-refresh'),
    },
    { type: 'separator' },
    {
      label: 'Selalu di Atas (Always on Top)',
      type: 'checkbox',
      checked: currentConfig.alwaysOnTop,
      click: (item) => persistConfig({ alwaysOnTop: item.checked }),
    },
    {
      label: 'Permukaan Widget',
      submenu: [
        ['Obsidian', 'obsidian'],
        ['Grafit', 'graphite'],
        ['Terang', 'light'],
      ].map(([label, value]) => ({
        label,
        type: 'radio',
        checked: currentConfig.surface === value,
        click: () => persistConfig({ surface: value }),
      })),
    },
    {
      label: 'Palet Kontribusi',
      submenu: [
        ['GitHub Hijau', 'github'],
        ['Zamrud', 'emerald'],
        ['Samudra', 'ocean'],
        ['Amber', 'amber'],
        ['Monokrom', 'mono'],
      ].map(([label, value]) => ({
        label,
        type: 'radio',
        checked: currentConfig.palette === value,
        click: () => persistConfig({ palette: value }),
      })),
    },
    {
      label: 'Interval Sinkron',
      submenu: [
        ['1 menit', 1],
        ['5 menit', 5],
        ['15 menit', 15],
        ['30 menit', 30],
        ['Manual', 0],
      ].map(([label, value]) => ({
        label,
        type: 'radio',
        checked: currentConfig.refreshMinutes === value,
        click: () => persistConfig({ refreshMinutes: value }),
      })),
    },
    { type: 'separator' },
    {
      label: 'Tutup Widget',
      click: () => app.quit(),
    },
  ]);
  menu.popup({ window: mainWindow });
}

function createWindow() {
  loadConfig();
  const display = screen.getPrimaryDisplay().workArea;
  const width = 760;
  const height = 278;
  const defaultX = display.x + display.width - width - 28;
  const defaultY = display.y + 28;

  mainWindow = new BrowserWindow({
    width,
    height,
    x: currentConfig.x ?? defaultX,
    y: currentConfig.y ?? defaultY,
    frame: false,
    transparent: true,
    resizable: false,
    hasShadow: true,
    alwaysOnTop: currentConfig.alwaysOnTop,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'widget.html'));

  let moveTimer = null;
  mainWindow.on('moved', () => {
    if (moveTimer) clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const [x, y] = mainWindow.getPosition();
      persistConfig({ x, y });
    }, 300);
  });
}

app.whenReady().then(() => {
  ipcMain.handle('github:fetch', (_event, username) =>
    fetchGitHubContributions(username),
  );
  ipcMain.handle('widget:get-config', () => currentConfig);
  ipcMain.handle('widget:save-config', (_event, patch) => persistConfig(patch));
  ipcMain.handle('widget:open-profile', (_event, username) => {
    if (!isValidUsername(username)) return false;
    return shell.openExternal(
      `https://github.com/${encodeURIComponent(username.trim())}`,
    );
  });
  ipcMain.on('widget:show-menu', () => showContextMenu());
  ipcMain.on('widget:close', () => app.quit());

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
