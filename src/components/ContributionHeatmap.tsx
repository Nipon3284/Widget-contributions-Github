import { useMemo, useState } from 'react';
import type {
  ContributionDay,
  WidgetPalette,
  WidgetSize,
  WidgetSurface,
} from '../types/github';
import {
  formatIndonesianDate,
  groupDaysIntoWeeks,
} from '../utils/contributions';
import { PALETTE_SWATCHES } from '../utils/widgetConfig';

interface ContributionHeatmapProps {
  days: ContributionDay[];
  palette: WidgetPalette;
  surface: WidgetSurface;
  size: WidgetSize;
  showLegend: boolean;
}

const SIZE_CONFIG: Record<
  WidgetSize,
  { cellPx: number; gapPx: number; radiusPx: number; fontPx: number }
> = {
  compact: { cellPx: 9, gapPx: 2.5, radiusPx: 2, fontPx: 10 },
  standard: { cellPx: 11, gapPx: 3, radiusPx: 2.5, fontPx: 11 },
  expanded: { cellPx: 12, gapPx: 3.5, radiusPx: 3, fontPx: 11 },
};

export function ContributionHeatmap({
  days,
  palette,
  surface,
  size,
  showLegend,
}: ContributionHeatmapProps) {
  const [hoveredDay, setHoveredDay] = useState<ContributionDay | null>(null);
  const weeks = useMemo(() => groupDaysIntoWeeks(days), [days]);

  const isLight = surface === 'light';
  const swatchColors = isLight
    ? PALETTE_SWATCHES[palette].light
    : PALETTE_SWATCHES[palette].dark;
  const dims = SIZE_CONFIG[size];
  const step = dims.cellPx + dims.gapPx;
  const labelColWidth = 28;
  const monthRowHeight = 18;
  const svgWidth = labelColWidth + Math.max(1, weeks.length) * step - dims.gapPx;
  const svgHeight = monthRowHeight + 7 * step - dims.gapPx;

  const mutedTextClass = isLight ? 'text-slate-500' : 'text-slate-400';
  const strongTextClass = isLight ? 'text-slate-900' : 'text-slate-100';
  const cellBorderColor = isLight
    ? 'rgba(15, 23, 42, 0.06)'
    : 'rgba(255, 255, 255, 0.05)';
  const labelFill = isLight ? '#64748B' : '#8B97A8';

  const latestDay = days.length > 0 ? days[days.length - 1] : null;
  const inspectedDay = hoveredDay ?? latestDay;

  return (
    <div className="w-full" data-testid="contribution-heatmap">
      <div className="subtle-scroll overflow-x-auto pb-1.5">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          role="img"
          aria-label={`Grafik kontribusi GitHub setahun terakhir selama ${days.length} hari`}
          className="block w-full min-w-[600px] h-auto select-none"
        >
          {/* Month labels */}
          {weeks.map((week, wIdx) =>
            week.monthLabel ? (
              <text
                key={`month-${wIdx}-${week.monthLabel}`}
                x={labelColWidth + wIdx * step}
                y={11}
                fill={labelFill}
                fontSize={dims.fontPx}
                fontFamily="var(--font-sans)"
              >
                {week.monthLabel}
              </text>
            ) : null,
          )}

          {/* Weekday labels (Sen, Rab, Jum) */}
          {[
            { row: 1, label: 'Sen' },
            { row: 3, label: 'Rab' },
            { row: 5, label: 'Jum' },
          ].map((item) => (
            <text
              key={item.label}
              x={0}
              y={monthRowHeight + item.row * step + dims.cellPx - 1.5}
              fill={labelFill}
              fontSize={dims.fontPx - 1}
              fontFamily="var(--font-sans)"
            >
              {item.label}
            </text>
          ))}

          {/* Contribution day cells */}
          {weeks.map((week, wIdx) =>
            week.days.map((day, dIdx) => {
              if (!day) return null;
              const x = labelColWidth + wIdx * step;
              const y = monthRowHeight + dIdx * step;
              const isSelected = hoveredDay?.date === day.date;

              return (
                <rect
                  key={day.date}
                  x={x}
                  y={y}
                  width={dims.cellPx}
                  height={dims.cellPx}
                  rx={dims.radiusPx}
                  ry={dims.radiusPx}
                  fill={swatchColors[day.level]}
                  stroke={isSelected ? (isLight ? '#0F172A' : '#F8FAFC') : cellBorderColor}
                  strokeWidth={isSelected ? 1.4 : 0.75}
                  tabIndex={0}
                  role="button"
                  aria-label={`${day.count} kontribusi pada ${formatIndonesianDate(day.date)}`}
                  onMouseEnter={() => setHoveredDay(day)}
                  onMouseLeave={() => setHoveredDay(null)}
                  onFocus={() => setHoveredDay(day)}
                  onBlur={() => setHoveredDay(null)}
                  className="cursor-pointer outline-none transition-opacity duration-150"
                >
                  <title>{`${day.count} kontribusi pada ${formatIndonesianDate(day.date)}`}</title>
                </rect>
              );
            }),
          )}
        </svg>
      </div>

      {/* Footer readout + intensity legend */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div
          className={`min-h-[18px] ${mutedTextClass}`}
          data-testid="heatmap-readout"
        >
          {inspectedDay ? (
            <span>
              <span className={`font-mono-tabular font-medium ${strongTextClass}`}>
                {inspectedDay.count.toLocaleString('id-ID')} kontribusi
              </span>
              <span aria-hidden="true" className="mx-1.5 opacity-60">
                ·
              </span>
              <span>
                {hoveredDay ? formatIndonesianDate(inspectedDay.date) : `Terbaru (${formatIndonesianDate(inspectedDay.date)})`}
              </span>
            </span>
          ) : (
            <span>Arahkan kursor ke kotak untuk melihat detail harian</span>
          )}
        </div>

        {showLegend && (
          <div
            className={`flex items-center gap-1.5 shrink-0 ${mutedTextClass}`}
            aria-label="Legenda intensitas kontribusi"
          >
            <span>Sedikit</span>
            <div className="flex items-center gap-[3px]">
              {swatchColors.map((hex, levelIdx) => (
                <span
                  key={levelIdx}
                  className="inline-block rounded-[2px]"
                  style={{
                    width: 10,
                    height: 10,
                    backgroundColor: hex,
                    border: `1px solid ${cellBorderColor}`,
                  }}
                />
              ))}
            </div>
            <span>Banyak</span>
          </div>
        )}
      </div>
    </div>
  );
}
