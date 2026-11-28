import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PictureInPicture2 } from 'lucide-react';
import type { ContributionsResponse, WidgetSettings } from './types/github';
import { generateSampleContributionData } from './utils/contributions';
import {
  DEFAULT_WIDGET_SETTINGS,
  parseSettingsFromUrl,
  sanitizeWidgetSettings,
} from './utils/widgetConfig';
import { TopBar, type StudioTab } from './components/TopBar';
import { ConfigSidebar } from './components/ConfigSidebar';
import { DesktopWidgetCard } from './components/DesktopWidgetCard';
import { AnalyticsView } from './components/AnalyticsView';
import { InstallDesktopView } from './components/InstallDesktopView';
import { WidgetOnlyView } from './components/WidgetOnlyView';

const STORAGE_SETTINGS_KEY = 'commitpane:settings:v1';
const STORAGE_RECENT_KEY = 'commitpane:recent-users:v1';
const DEFAULT_RECENT_USERS = ['torvalds', 'gaearon', 'yyx990803', 'sindresorhus'];
const WALLPAPER_SRC =
  '/src/assets/images/desktop_wallpaper_slate_1795824190994.jpg';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface DocumentPiP {
  requestWindow: (options?: {
    width?: number;
    height?: number;
  }) => Promise<Window>;
}

declare global {
  interface Window {
    documentPictureInPicture?: DocumentPiP;
  }
}

function loadInitialState(): {
  settings: WidgetSettings;
  isWidgetMode: boolean;
  useDemo: boolean;
} {
  let stored: Partial<WidgetSettings> | null = null;
  try {
    const raw = window.localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) stored = JSON.parse(raw) as Partial<WidgetSettings>;
  } catch {
    // Ignore storage read errors
  }
  const base = sanitizeWidgetSettings(stored, DEFAULT_WIDGET_SETTINGS);
  return parseSettingsFromUrl(window.location.search, base);
}

function loadRecentUsers(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_RECENT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .filter((item): item is string => typeof item === 'string')
          .slice(0, 6);
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_RECENT_USERS;
}

export default function App() {
  const initialRef = useRef<ReturnType<typeof loadInitialState> | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadInitialState();
  }

  const [settings, setSettings] = useState<WidgetSettings>(
    initialRef.current.settings,
  );
  const [isWidgetMode, setIsWidgetMode] = useState<boolean>(
    initialRef.current.isWidgetMode,
  );
  const [activeTab, setActiveTab] = useState<StudioTab>('preview');
  const [recentUsers, setRecentUsers] = useState<string[]>(loadRecentUsers);
  const [wallpaperError, setWallpaperError] = useState(false);

  const [data, setData] = useState<ContributionsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsToNextRefresh, setSecondsToNextRefresh] = useState<number | null>(
    settings.refreshMinutes > 0 ? settings.refreshMinutes * 60 : null,
  );

  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const [pipMountNode, setPipMountNode] = useState<HTMLElement | null>(null);
  const [clockText, setClockText] = useState<string>(() =>
    new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  );

  const pipSupported =
    typeof window !== 'undefined' && 'documentPictureInPicture' in window;

  // Persist settings to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_SETTINGS_KEY,
        JSON.stringify(settings),
      );
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  // Persist recent usernames
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_RECENT_KEY,
        JSON.stringify(recentUsers),
      );
    } catch {
      // Ignore quota errors
    }
  }, [recentUsers]);

  // Listen for PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Desktop preview subtle menu bar clock
  useEffect(() => {
    const updateClock = () => {
      setClockText(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      );
    };
    const timer = window.setInterval(updateClock, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Fetch real GitHub contributions via backend proxy
  const fetchContributions = useCallback(
    async (username: string, options?: { fresh?: boolean; silent?: boolean }) => {
      const fresh = options?.fresh ?? false;
      const silent = options?.silent ?? false;

      if (initialRef.current?.useDemo && !fresh) {
        setData(generateSampleContributionData(username));
        setIsLoading(false);
        setIsRefreshing(false);
        setError(null);
        return;
      }

      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
        setIsRefreshing(true);
      }
      setError(null);

      try {
        const query = new URLSearchParams({ username });
        if (fresh) query.set('fresh', '1');
        const res = await fetch(`/api/github/contributions?${query.toString()}`);
        const json = (await res.json()) as ContributionsResponse & {
          error?: string;
        };

        if (!res.ok) {
          throw new Error(
            json.error || `Gagal mengambil data kontribusi (HTTP ${res.status}).`,
          );
        }

        setData(json);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Tidak dapat terhubung ke server kontribusi GitHub.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [],
  );

  // Trigger fetch whenever username changes
  useEffect(() => {
    setData(null);
    fetchContributions(settings.username);
  }, [settings.username, fetchContributions]);

  // Real-time polling countdown timer
  useEffect(() => {
    if (settings.refreshMinutes <= 0) {
      setSecondsToNextRefresh(null);
      return;
    }

    const totalSec = settings.refreshMinutes * 60;
    setSecondsToNextRefresh(totalSec);

    const intervalId = window.setInterval(() => {
      setSecondsToNextRefresh((prev) => {
        if (prev === null) return totalSec;
        if (prev <= 1) {
          fetchContributions(settings.username, { fresh: true, silent: true });
          return totalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [settings.refreshMinutes, settings.username, fetchContributions]);

  const handleUpdateSettings = useCallback((patch: Partial<WidgetSettings>) => {
    setSettings((prev) => sanitizeWidgetSettings({ ...prev, ...patch }, prev));
  }, []);

  const handleChangeUsername = useCallback((username: string) => {
    setSettings((prev) => ({ ...prev, username }));
    setRecentUsers((prev) => {
      const filtered = prev.filter(
        (u) => u.toLowerCase() !== username.toLowerCase(),
      );
      return [username, ...filtered].slice(0, 6);
    });
  }, []);

  const handleManualRefresh = useCallback(() => {
    if (settings.refreshMinutes > 0) {
      setSecondsToNextRefresh(settings.refreshMinutes * 60);
    }
    fetchContributions(settings.username, { fresh: true, silent: Boolean(data) });
  }, [settings.refreshMinutes, settings.username, data, fetchContributions]);

  const handleLoadSample = useCallback(() => {
    setError(null);
    setData(generateSampleContributionData(settings.username));
  }, [settings.username]);

  const handleTriggerPwaInstall = useCallback(async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    setDeferredInstallPrompt(null);
  }, [deferredInstallPrompt]);

  const handleToggleFloatingPip = useCallback(async () => {
    if (pipWindow && !pipWindow.closed) {
      pipWindow.close();
      setPipWindow(null);
      setPipMountNode(null);
      return;
    }
    if (!window.documentPictureInPicture) return;

    try {
      const width = settings.size === 'compact' ? 680 : 820;
      const height = settings.size === 'expanded' ? 400 : 310;
      const win = await window.documentPictureInPicture.requestWindow({
        width,
        height,
      });

      // Copy compiled stylesheets into PiP window so Tailwind styles apply seamlessly
      Array.from(document.styleSheets).forEach((sheet) => {
        try {
          if (sheet.href) {
            const link = win.document.createElement('link');
            link.rel = 'stylesheet';
            link.href = sheet.href;
            win.document.head.appendChild(link);
          } else {
            const rules = Array.from(sheet.cssRules)
              .map((r) => r.cssText)
              .join('\n');
            const style = win.document.createElement('style');
            style.textContent = rules;
            win.document.head.appendChild(style);
          }
        } catch {
          // Ignore cross-origin stylesheet access errors
        }
      });

      win.document.documentElement.classList.add('dark');
      win.document.body.className =
        'm-0 bg-[#090D12] p-3 flex items-center justify-center min-h-screen';
      const mount = win.document.createElement('div');
      mount.className = 'w-full flex justify-center';
      win.document.body.appendChild(mount);

      win.addEventListener('pagehide', () => {
        setPipWindow(null);
        setPipMountNode(null);
      });

      setPipWindow(win);
      setPipMountNode(mount);
    } catch {
      // User dismissed or browser blocked PiP
    }
  }, [pipWindow, settings.size]);

  const pipPortal =
    pipMountNode && pipWindow && !pipWindow.closed
      ? createPortal(
          <DesktopWidgetCard
            data={data}
            settings={settings}
            isLoading={isLoading}
            isRefreshing={isRefreshing}
            error={error}
            secondsToNextRefresh={secondsToNextRefresh}
            onRefresh={handleManualRefresh}
            onLoadSample={handleLoadSample}
            compactChrome
          />,
          pipMountNode,
        )
      : null;

  if (isWidgetMode) {
    return (
      <>
        <WidgetOnlyView
          data={data}
          settings={settings}
          isLoading={isLoading}
          isRefreshing={isRefreshing}
          error={error}
          secondsToNextRefresh={secondsToNextRefresh}
          pipSupported={pipSupported}
          pipActive={Boolean(pipWindow && !pipWindow.closed)}
          onRefresh={handleManualRefresh}
          onLoadSample={handleLoadSample}
          onExitWidgetMode={() => setIsWidgetMode(false)}
          onOpenFloatingPip={handleToggleFloatingPip}
        />
        {pipPortal}
      </>
    );
  }

  const formattedDateTop = new Date().toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0F14] text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onEnterWidgetMode={() => setIsWidgetMode(true)}
      />

      {/* Mobile-only clean 3-tab navigation bar (non-sticky so header stays compact) */}
      <nav
        aria-label="Navigasi seluler"
        className="flex md:hidden items-center justify-around border-b border-white/[0.08] bg-[#0D1218] px-3"
      >
        {(
          [
            { id: 'preview', label: 'Pratinjau' },
            { id: 'analytics', label: 'Statistik' },
            { id: 'install', label: 'Pasang di Laptop' },
          ] as { id: StudioTab; label: string }[]
        ).map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => setActiveTab(item.id)}
              className={`relative py-3 text-xs font-medium whitespace-nowrap transition-colors ${
                isActive ? 'text-slate-100' : 'text-slate-400'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-emerald-400"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row">
        <ConfigSidebar
          settings={settings}
          recentUsers={recentUsers}
          onChangeUsername={handleChangeUsername}
          onUpdateSettings={handleUpdateSettings}
        />

        <main className="order-1 lg:order-2 flex-1 min-w-0">
          {activeTab === 'preview' && (
            <div className="flex h-full flex-col p-4 sm:p-6">
              {/* Subtle Canvas Context Header */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-200">
                    Pratinjau Widget Desktop
                  </h2>
                  <p className="text-xs text-slate-400">
                    Arahkan kursor ke kotak tanggal untuk memeriksa jumlah kontribusi harian.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {pipSupported && (
                    <button
                      type="button"
                      onClick={handleToggleFloatingPip}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.08]"
                    >
                      <PictureInPicture2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {pipWindow && !pipWindow.closed
                          ? 'Tutup Mengambang'
                          : 'Sematkan Mengambang'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('install')}
                    className="rounded-lg border border-white/[0.10] bg-transparent px-3 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.06] hover:text-slate-100"
                  >
                    Panduan Pasang
                  </button>
                </div>
              </div>

              {/* Realistic Laptop Desktop Preview Canvas */}
              <div
                data-testid="desktop-preview-canvas"
                className={`relative flex flex-1 min-h-[520px] flex-col overflow-hidden rounded-2xl border border-white/[0.08] ${
                  settings.backdrop === 'desktop'
                    ? 'bg-[#10151D]'
                    : 'bg-[#0D1117]'
                }`}
              >
                {settings.backdrop === 'desktop' && !wallpaperError && (
                  <img
                    src={WALLPAPER_SRC}
                    alt="Latar pratinjau desktop laptop"
                    referrerPolicy="no-referrer"
                    onError={() => setWallpaperError(true)}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-90"
                  />
                )}

                {settings.backdrop === 'desktop' && (
                  <>
                    {/* Subtle contrast scrim */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/45"
                    />
                    {/* Minimal laptop menu bar */}
                    <div
                      aria-hidden="true"
                      className="relative z-10 flex h-8 items-center justify-between border-b border-white/[0.08] bg-black/35 px-4 text-[11px] text-slate-200/90 backdrop-blur-md"
                    >
                      <div className="flex items-center gap-4 font-medium">
                        <span className="font-semibold text-white">Desktop</span>
                        <span className="text-slate-300/80 hidden sm:inline">GitHub Monitor</span>
                      </div>
                      <div className="font-mono-tabular text-slate-200/90">
                        {formattedDateTop} · {clockText}
                      </div>
                    </div>
                  </>
                )}

                {/* Live Floating Widget Surface */}
                <div className="relative z-10 flex flex-1 items-center justify-center p-4 sm:p-8 lg:p-10">
                  <DesktopWidgetCard
                    data={data}
                    settings={settings}
                    isLoading={isLoading}
                    isRefreshing={isRefreshing}
                    error={error}
                    secondsToNextRefresh={secondsToNextRefresh}
                    onRefresh={handleManualRefresh}
                    onLoadSample={handleLoadSample}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              data={data}
              settings={settings}
              isLoading={isLoading}
            />
          )}

          {activeTab === 'install' && (
            <InstallDesktopView
              settings={settings}
              pipSupported={pipSupported}
              pipActive={Boolean(pipWindow && !pipWindow.closed)}
              canInstallPwa={Boolean(deferredInstallPrompt)}
              onOpenFloatingPip={handleToggleFloatingPip}
              onTriggerPwaInstall={handleTriggerPwaInstall}
              onEnterWidgetMode={() => setIsWidgetMode(true)}
            />
          )}
        </main>
      </div>

      {pipPortal}
    </div>
  );
}
