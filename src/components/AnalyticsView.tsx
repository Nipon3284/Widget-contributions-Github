import { useMemo, useState } from 'react';
import type { ContributionsResponse, WidgetSettings } from '../types/github';
import { formatIndonesianDate } from '../utils/contributions';
import { PALETTE_SWATCHES } from '../utils/widgetConfig';

interface AnalyticsViewProps {
  data: ContributionsResponse | null;
  settings: WidgetSettings;
  isLoading: boolean;
}

const LEVEL_LABELS = ['Tidak ada', 'Ringan', 'Sedang', 'Tinggi', 'Sangat tinggi'];

export function AnalyticsView({ data, settings, isLoading }: AnalyticsViewProps) {
  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null);

  const topDays = useMemo(() => {
    if (!data) return [];
    return [...data.days]
      .filter((d) => d.count > 0)
      .sort((a, b) => b.count - a.count || b.date.localeCompare(a.date))
      .slice(0, 8);
  }, [data]);

  if (isLoading && !data) {
    return (
      <div className="mx-auto max-w-[1040px] space-y-6 p-6 sm:p-8">
        <div className="h-7 w-64 rounded bg-white/[0.06] animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-white/[0.04] animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-xl bg-white/[0.04] animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-[1040px] p-6 sm:p-8 text-sm text-slate-400">
        Pilih akun GitHub di panel kiri untuk melihat statistik kontribusi setahun terakhir.
      </div>
    );
  }

  const { analytics, profile } = data;
  const accentHex = PALETTE_SWATCHES[settings.palette].accent;
  const maxMonth = Math.max(1, ...analytics.monthlyTotals.map((m) => m.total));
  const maxWeekday = Math.max(1, ...analytics.weekdayTotals.map((w) => w.total));

  const inspectedMonth =
    analytics.monthlyTotals.find((m) => m.key === hoveredMonthKey) ?? null;

  return (
    <div className="mx-auto max-w-[1040px] space-y-8 p-6 sm:p-8">
      {/* Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-100">
            Statistik Kontribusi
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Ringkasan aktivitas 12 bulan terakhir untuk{' '}
            <span className="font-mono-tabular text-slate-200">@{profile.login}</span>
          </p>
        </div>
        <div className="text-xs font-mono-tabular text-slate-400">
          {analytics.activeDays} dari {analytics.totalDays} hari aktif ({analytics.activeRate}%)
        </div>
      </div>

      {/* 4-column KPI strip separated by hairlines (zero nested cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-b border-white/[0.08] pb-7">
        <div>
          <div className="text-xs text-slate-400">Total 1 Tahun</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-slate-100">
            {analytics.totalContributions.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Hari ini: <span className="font-mono-tabular text-slate-300">{analytics.todayCount}</span>
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-400">7 Hari Terakhir</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-slate-100">
            {analytics.last7DaysTotal.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Rata-rata <span className="font-mono-tabular text-slate-300">{analytics.dailyAverage}</span> / hari
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-400">Streak Aktif</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-slate-100">
            {analytics.currentStreak}{' '}
            <span className="text-sm font-normal text-slate-400">hari</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Rekor terbaik: <span className="font-mono-tabular text-slate-300">{analytics.longestStreak} hari</span>
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-400">Konsistensi</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-slate-100">
            {analytics.activeRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {analytics.activeDays} hari berkontribusi
          </div>
        </div>
      </div>

      {/* 2-Column Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Monthly Trend */}
        <section className="lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#0F141B] p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Volume Kontribusi Bulanan
            </h2>
            <span className="font-mono-tabular text-xs text-slate-400">
              {inspectedMonth
                ? `${inspectedMonth.label}: ${inspectedMonth.total.toLocaleString('id-ID')} kontribusi`
                : '12 bulan terakhir'}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-12 items-end gap-2 h-44">
            {analytics.monthlyTotals.map((m) => {
              const pct = Math.max(4, Math.round((m.total / maxMonth) * 100));
              const isHovered = hoveredMonthKey === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onMouseEnter={() => setHoveredMonthKey(m.key)}
                  onMouseLeave={() => setHoveredMonthKey(null)}
                  onFocus={() => setHoveredMonthKey(m.key)}
                  onBlur={() => setHoveredMonthKey(null)}
                  aria-label={`${m.label}: ${m.total} kontribusi`}
                  className="group flex h-full flex-col items-center justify-end gap-2 focus-visible:outline-none"
                >
                  <span
                    className={`font-mono-tabular text-[10px] transition-opacity ${
                      isHovered ? 'text-slate-100 opacity-100' : 'text-slate-500 opacity-80'
                    }`}
                  >
                    {m.total}
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-[4px] transition-opacity duration-150"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: m.total > 0 ? accentHex : '#1E293B',
                        opacity: isHovered ? 1 : m.total > 0 ? 0.8 : 0.4,
                      }}
                    />
                  </div>
                  <span className="text-[11px] text-slate-400">{m.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Weekday Rhythm */}
        <section className="lg:col-span-5 rounded-xl border border-white/[0.08] bg-[#0F141B] p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Ritme Hari Kerja
            </h2>
            <span className="text-xs text-slate-400">Total & rata-rata</span>
          </div>

          <div className="mt-5 space-y-3">
            {analytics.weekdayTotals.map((day) => {
              const widthPct = Math.round((day.total / maxWeekday) * 100);
              return (
                <div key={day.dayIndex} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{day.label}</span>
                    <span className="font-mono-tabular text-slate-400">
                      <strong className="font-medium text-slate-200">
                        {day.total.toLocaleString('id-ID')}
                      </strong>{' '}
                      · {day.average}/hr
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(day.total > 0 ? 4 : 0, widthPct)}%`,
                        backgroundColor: accentHex,
                        opacity: 0.85,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Top Productive Days Table */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0F141B] overflow-hidden">
        <div className="border-b border-white/[0.08] px-5 py-4 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Hari Paling Produktif
          </h2>
          <span className="text-xs text-slate-400">8 tanggal teratas dalam setahun</span>
        </div>

        {topDays.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-400">
            Belum ada hari dengan kontribusi tercatat dalam setahun terakhir.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] text-xs text-slate-400">
                  <th className="px-5 py-3 font-medium">Tanggal</th>
                  <th className="px-5 py-3 font-medium">Intensitas</th>
                  <th className="px-5 py-3 text-right font-medium">Kontribusi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {topDays.map((day) => (
                  <tr
                    key={day.date}
                    className="transition-colors hover:bg-white/[0.02]"
                  >
                    <td className="px-5 py-2.5 text-slate-200">
                      {formatIndonesianDate(day.date)}
                    </td>
                    <td className="px-5 py-2.5 text-xs text-slate-400">
                      {LEVEL_LABELS[day.level]}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono-tabular font-medium text-slate-100">
                      {day.count.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
