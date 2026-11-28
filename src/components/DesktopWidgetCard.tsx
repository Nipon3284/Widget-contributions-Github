import { useState } from 'react';
import { ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';
import type { ContributionsResponse, WidgetSettings } from '../types/github';
import { formatIndonesianDate } from '../utils/contributions';
import { PALETTE_SWATCHES } from '../utils/widgetConfig';
import { ContributionHeatmap } from './ContributionHeatmap';

interface DesktopWidgetCardProps {
  data: ContributionsResponse | null;
  settings: WidgetSettings;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  secondsToNextRefresh: number | null;
  onRefresh: () => void;
  onLoadSample?: () => void;
  compactChrome?: boolean;
}

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatTimeId(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

export function DesktopWidgetCard({
  data,
  settings,
  isLoading,
  isRefreshing,
  error,
  secondsToNextRefresh,
  onRefresh,
  onLoadSample,
  compactChrome = false,
}: DesktopWidgetCardProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const isLight = settings.surface === 'light';
  const surfaceClasses =
    settings.surface === 'light'
      ? 'bg-white/95 text-slate-900 border-slate-900/[0.10] shadow-[0_24px_60px_-20px_rgba(15,23,42,0.22)]'
      : settings.surface === 'graphite'
        ? 'bg-[#171D26]/82 text-slate-100 border-white/[0.12] backdrop-blur-2xl shadow-[0_28px_70px_-20px_rgba(0,0,0,0.65)]'
        : 'bg-[#0F141B]/95 text-slate-100 border-white/[0.09] backdrop-blur-xl shadow-[0_28px_70px_-20px_rgba(0,0,0,0.72)]';

  const dividerClass = isLight ? 'border-slate-900/[0.08]' : 'border-white/[0.08]';
  const mutedClass = isLight ? 'text-slate-500' : 'text-slate-400';
  const strongClass = isLight ? 'text-slate-900' : 'text-slate-100';
  const subtleBtnClass = isLight
    ? 'text-slate-600 hover:bg-slate-900/[0.06] hover:text-slate-950'
    : 'text-slate-400 hover:bg-white/[0.07] hover:text-slate-100';

  const containerMaxWidth =
    settings.size === 'compact'
      ? 'max-w-[680px]'
      : settings.size === 'expanded'
        ? 'max-w-[880px]'
        : 'max-w-[800px]';

  const paddingClass =
    settings.size === 'compact' ? 'p-4 sm:p-5' : 'p-5 sm:p-6';

  const accentHex = PALETTE_SWATCHES[settings.palette].accent;

  // Loading skeleton matching card geometry
  if (isLoading && !data) {
    return (
      <section
        aria-label="Memuat widget kontribusi GitHub"
        data-testid="widget-skeleton"
        className={`w-full ${containerMaxWidth} rounded-2xl border ${surfaceClasses} ${paddingClass} transition-colors duration-200`}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`h-9 w-9 rounded-full animate-pulse ${isLight ? 'bg-slate-200' : 'bg-white/[0.08]'}`} />
            <div className="space-y-1.5">
              <div className={`h-4 w-48 rounded animate-pulse ${isLight ? 'bg-slate-200' : 'bg-white/[0.08]'}`} />
              <div className={`h-3 w-28 rounded animate-pulse ${isLight ? 'bg-slate-100' : 'bg-white/[0.05]'}`} />
            </div>
          </div>
          <div className={`h-8 w-8 rounded-lg animate-pulse ${isLight ? 'bg-slate-100' : 'bg-white/[0.06]'}`} />
        </div>
        <div className={`mt-5 h-[118px] w-full rounded-lg animate-pulse ${isLight ? 'bg-slate-100' : 'bg-white/[0.04]'}`} />
        {settings.showMetrics && (
          <div className={`mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t pt-4 ${dividerClass}`}>
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="space-y-1.5">
                <div className={`h-3 w-16 rounded animate-pulse ${isLight ? 'bg-slate-100' : 'bg-white/[0.05]'}`} />
                <div className={`h-5 w-20 rounded animate-pulse ${isLight ? 'bg-slate-200' : 'bg-white/[0.08]'}`} />
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  // Error state when no data has been loaded yet
  if (error && !data) {
    return (
      <section
        aria-label="Status kesalahan widget"
        data-testid="widget-error"
        className={`w-full ${containerMaxWidth} rounded-2xl border ${surfaceClasses} ${paddingClass}`}
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2 className={`font-display text-base font-semibold ${strongClass}`}>
              Tidak dapat memuat kontribusi @{settings.username}
            </h2>
            <p className={`mt-1 text-sm leading-relaxed ${mutedClass}`}>
              {error}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onRefresh}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isLight
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'bg-slate-100 text-slate-950 hover:bg-white'
                }`}
              >
                Coba Lagi
              </button>
              {onLoadSample && (
                <button
                  type="button"
                  onClick={onLoadSample}
                  className={`rounded-lg border px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${dividerClass} ${subtleBtnClass}`}
                >
                  Lihat Contoh Offline
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!data) return null;

  const { profile, analytics, totalContributions, days, fetchedAt, source } = data;
  const initials = (profile.name || profile.login).slice(0, 2).toUpperCase();
  const maxMonthTotal = Math.max(
    1,
    ...analytics.monthlyTotals.map((m) => m.total),
  );
  const showMonthly =
    settings.showMonthlyBar || settings.size === 'expanded';

  return (
    <section
      aria-label={`Widget kontribusi GitHub untuk ${profile.login}`}
      data-testid="desktop-widget-card"
      className={`w-full ${containerMaxWidth} rounded-2xl border ${surfaceClasses} ${paddingClass} transition-colors duration-200`}
    >
      {/* Widget Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {profile.avatarUrl && !avatarFailed ? (
            <img
              src={profile.avatarUrl}
              alt={`Foto profil ${profile.login}`}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className={`h-9 w-9 rounded-full object-cover shrink-0 border ${dividerClass}`}
            />
          ) : (
            <div
              aria-hidden="true"
              className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold shrink-0 border ${dividerClass} ${
                isLight ? 'bg-slate-100 text-slate-700' : 'bg-white/[0.06] text-slate-200'
              }`}
            >
              {initials}
            </div>
          )}

          <div className="min-w-0">
            <h1
              data-testid="widget-headline"
              className={`font-display text-base sm:text-lg font-bold tracking-tight ${strongClass}`}
            >
              <span className="font-mono-tabular">
                {totalContributions.toLocaleString('id-ID')}
              </span>{' '}
              contributions in the last year
            </h1>
            <div className={`mt-0.5 flex flex-wrap items-center gap-1.5 text-xs ${mutedClass}`}>
              <a
                href={profile.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1 font-mono-tabular transition-colors ${
                  isLight ? 'hover:text-slate-900' : 'hover:text-slate-200'
                }`}
              >
                <span>@{profile.login}</span>
                {!compactChrome && (
                  <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
                )}
              </a>
              {profile.name && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[180px]">{profile.name}</span>
                </>
              )}
              {source === 'sample' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Data contoh offline</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Real-time sync metadata + manual refresh control */}
        <div className="flex items-center gap-2 shrink-0">
          <div className={`text-right text-[11px] leading-tight font-mono-tabular ${mutedClass}`}>
            <div>Sinkron {formatTimeId(fetchedAt)}</div>
            <div>
              {settings.refreshMinutes > 0 && secondsToNextRefresh !== null
                ? `Berikutnya ${formatCountdown(secondsToNextRefresh)}`
                : 'Mode manual'}
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Perbarui kontribusi sekarang"
            title="Perbarui kontribusi sekarang"
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 disabled:opacity-50 ${subtleBtnClass}`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Inline non-blocking error banner if refresh failed while cached data is visible */}
      {error && (
        <div
          role="status"
          className={`mt-3 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
            isLight
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-amber-500/25 bg-amber-500/10 text-amber-200'
          }`}
        >
          <span className="truncate">{error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="font-semibold underline whitespace-nowrap shrink-0"
          >
            Ulangi
          </button>
        </div>
      )}

      {/* Contribution Heatmap */}
      <div className="mt-4">
        <ContributionHeatmap
          days={days}
          palette={settings.palette}
          surface={settings.surface}
          size={settings.size}
          showLegend={settings.showLegend}
        />
      </div>

      {/* Hairline-separated Metrics Strip (zero pills, tabular numerals) */}
      {settings.showMetrics && (
        <div
          data-testid="widget-metrics"
          className={`mt-4 grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-3 border-t pt-4 ${dividerClass}`}
        >
          <div>
            <div className={`text-[11px] ${mutedClass}`}>Streak Aktif</div>
            <div className={`mt-0.5 font-mono-tabular text-base font-semibold ${strongClass}`}>
              {analytics.currentStreak} <span className={`text-xs font-normal ${mutedClass}`}>hari</span>
            </div>
          </div>

          <div>
            <div className={`text-[11px] ${mutedClass}`}>Rekor Streak</div>
            <div className={`mt-0.5 font-mono-tabular text-base font-semibold ${strongClass}`}>
              {analytics.longestStreak} <span className={`text-xs font-normal ${mutedClass}`}>hari</span>
            </div>
          </div>

          <div>
            <div className={`text-[11px] ${mutedClass}`}>Hari Terbaik</div>
            <div className={`mt-0.5 font-mono-tabular text-base font-semibold ${strongClass}`}>
              {analytics.bestDay ? analytics.bestDay.count.toLocaleString('id-ID') : 0}{' '}
              <span className={`text-xs font-normal ${mutedClass}`}>
                {analytics.bestDay
                  ? formatIndonesianDate(analytics.bestDay.date).slice(5, 11)
                  : '—'}
              </span>
            </div>
          </div>

          <div>
            <div className={`text-[11px] ${mutedClass}`}>Rata-rata Harian</div>
            <div className={`mt-0.5 font-mono-tabular text-base font-semibold ${strongClass}`}>
              {analytics.dailyAverage.toLocaleString('id-ID')}{' '}
              <span className={`text-xs font-normal ${mutedClass}`}>/ hari</span>
            </div>
          </div>
        </div>
      )}

      {/* Expanded 12-Month Activity Strip */}
      {showMonthly && analytics.monthlyTotals.length > 0 && (
        <div
          data-testid="widget-monthly-bar"
          className={`mt-4 border-t pt-4 ${dividerClass}`}
        >
          <div className="mb-2.5 flex items-center justify-between text-[11px]">
            <span className={mutedClass}>Distribusi 12 Bulan Terakhir</span>
            <span className={`font-mono-tabular ${mutedClass}`}>
              7 hari terakhir: <strong className={strongClass}>{analytics.last7DaysTotal}</strong>
            </span>
          </div>
          <div className="grid grid-cols-12 items-end gap-1.5 h-12">
            {analytics.monthlyTotals.map((m) => {
              const pct = Math.max(8, Math.round((m.total / maxMonthTotal) * 100));
              return (
                <div
                  key={m.key}
                  className="flex h-full flex-col items-center justify-end gap-1"
                  title={`${m.label}: ${m.total} kontribusi`}
                >
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-[3px] transition-opacity hover:opacity-90"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: m.total > 0 ? accentHex : isLight ? '#E2E8F0' : '#1F2937',
                        opacity: m.total > 0 ? 0.85 : 0.45,
                      }}
                    />
                  </div>
                  <span className={`text-[10px] leading-none ${mutedClass}`}>
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
