import { useState, type FormEvent } from 'react';
import type {
  BackdropMode,
  RefreshIntervalMinutes,
  WidgetPalette,
  WidgetSettings,
  WidgetSize,
  WidgetSurface,
} from '../types/github';
import { isValidGitHubUsername } from '../utils/contributions';
import { PALETTE_SWATCHES } from '../utils/widgetConfig';

interface ConfigSidebarProps {
  settings: WidgetSettings;
  recentUsers: string[];
  onChangeUsername: (username: string) => void;
  onUpdateSettings: (patch: Partial<WidgetSettings>) => void;
}

const INTERVAL_OPTIONS: { value: RefreshIntervalMinutes; label: string }[] = [
  { value: 1, label: '1 mnt' },
  { value: 5, label: '5 mnt' },
  { value: 15, label: '15 mnt' },
  { value: 30, label: '30 mnt' },
  { value: 0, label: 'Manual' },
];

const SURFACE_OPTIONS: { value: WidgetSurface; label: string }[] = [
  { value: 'obsidian', label: 'Obsidian' },
  { value: 'graphite', label: 'Grafit' },
  { value: 'light', label: 'Terang' },
];

const SIZE_OPTIONS: { value: WidgetSize; label: string }[] = [
  { value: 'compact', label: 'Kompak' },
  { value: 'standard', label: 'Standar' },
  { value: 'expanded', label: 'Lengkap' },
];

export function ConfigSidebar({
  settings,
  recentUsers,
  onChangeUsername,
  onUpdateSettings,
}: ConfigSidebarProps) {
  const [inputValue, setInputValue] = useState(settings.username);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inputValue.trim().replace(/^@/, '');
    if (!cleaned) {
      setValidationError('Masukkan username GitHub terlebih dahulu.');
      return;
    }
    if (!isValidGitHubUsername(cleaned)) {
      setValidationError(
        'Format username tidak valid. Gunakan huruf, angka, dan tanda hubung tunggal.',
      );
      return;
    }
    setValidationError(null);
    setInputValue(cleaned);
    onChangeUsername(cleaned);
  };

  const handleQuickSelect = (user: string) => {
    setValidationError(null);
    setInputValue(user);
    onChangeUsername(user);
  };

  return (
    <aside
      aria-label="Pengaturan widget"
      className="order-2 lg:order-1 w-full lg:w-[292px] shrink-0 border-t lg:border-t-0 lg:border-r border-white/[0.08] bg-[#0D1218] p-4 sm:p-5 space-y-4"
    >
      {/* 1. GitHub Account Form */}
      <div>
        <form onSubmit={handleSubmit} noValidate>
          <label
            htmlFor="github-username-input"
            className="block text-xs font-medium text-slate-300"
          >
            Username GitHub
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono-tabular text-xs text-slate-500"
              >
                @
              </span>
              <input
                id="github-username-input"
                type="text"
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="nama-akun"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={validationError ? 'true' : 'false'}
                className={`w-full rounded-lg border bg-[#090D12] py-1.5 pl-7 pr-3 font-mono-tabular text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 ${
                  validationError
                    ? 'border-rose-500/70 focus:ring-rose-500/40'
                    : 'border-white/[0.10] focus:border-emerald-400/60 focus:ring-emerald-400/25'
                }`}
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              Pantau
            </button>
          </div>
          {validationError && (
            <p
              role="alert"
              data-testid="username-error"
              className="mt-1.5 text-xs text-rose-400 leading-relaxed"
            >
              {validationError}
            </p>
          )}
        </form>

        {/* Quick switch recent accounts */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
          <span>Cepat:</span>
          {recentUsers.map((user) => {
            const active =
              user.toLowerCase() === settings.username.toLowerCase();
            return (
              <button
                key={user}
                type="button"
                onClick={() => handleQuickSelect(user)}
                className={`font-mono-tabular transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-emerald-400 font-medium'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {user}
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-white/[0.07]" />

      {/* 2. Real-time Refresh Interval */}
      <div>
        <div className="text-xs font-medium text-slate-300">
          Interval Sinkron Real-Time
        </div>
        <div
          role="group"
          aria-label="Interval sinkron otomatis"
          className="mt-1.5 grid grid-cols-5 gap-1 rounded-lg bg-[#090D12] p-1 border border-white/[0.07]"
        >
          {INTERVAL_OPTIONS.map((opt) => {
            const active = settings.refreshMinutes === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateSettings({ refreshMinutes: opt.value })}
                className={`rounded-md py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Surface Style */}
      <div>
        <div className="text-xs font-medium text-slate-300">
          Permukaan Widget
        </div>
        <div
          role="group"
          aria-label="Permukaan widget"
          className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-[#090D12] p-1 border border-white/[0.07]"
        >
          {SURFACE_OPTIONS.map((opt) => {
            const active = settings.surface === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateSettings({ surface: opt.value })}
                className={`rounded-md py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Color Palette */}
      <div>
        <div className="text-xs font-medium text-slate-300">
          Palet Kontribusi
        </div>
        <div className="mt-1.5 space-y-1">
          {(Object.keys(PALETTE_SWATCHES) as WidgetPalette[]).map((key) => {
            const item = PALETTE_SWATCHES[key];
            const active = settings.palette === key;
            const previewColors =
              settings.surface === 'light' ? item.light : item.dark;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateSettings({ palette: key })}
                className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                  active
                    ? 'border-emerald-400/50 bg-white/[0.05] text-slate-100'
                    : 'border-transparent bg-transparent text-slate-400 hover:bg-white/[0.03] hover:text-slate-200'
                }`}
              >
                <span className="font-medium whitespace-nowrap">{item.label}</span>
                <span className="flex items-center gap-1" aria-hidden="true">
                  {previewColors.slice(1).map((hex, i) => (
                    <span
                      key={i}
                      className="h-2.5 w-2.5 rounded-[2px]"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Widget Size */}
      <div>
        <div className="text-xs font-medium text-slate-300">
          Ukuran & Kepadatan
        </div>
        <div
          role="group"
          aria-label="Ukuran widget"
          className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-[#090D12] p-1 border border-white/[0.07]"
        >
          {SIZE_OPTIONS.map((opt) => {
            const active = settings.size === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateSettings({ size: opt.value })}
                className={`rounded-md py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-white/[0.07]" />

      {/* 6. Visibility Toggles */}
      <div className="space-y-2.5">
        <div className="text-xs font-medium text-slate-300">Elemen Tampilan</div>

        <ToggleRow
          id="toggle-metrics"
          label="Ringkasan Streak & Rata-rata"
          checked={settings.showMetrics}
          onChange={(checked) => onUpdateSettings({ showMetrics: checked })}
        />
        <ToggleRow
          id="toggle-legend"
          label="Legenda Intensitas"
          checked={settings.showLegend}
          onChange={(checked) => onUpdateSettings({ showLegend: checked })}
        />
        <ToggleRow
          id="toggle-monthly"
          label="Grafik Ringkas 12 Bulan"
          checked={settings.showMonthlyBar || settings.size === 'expanded'}
          disabled={settings.size === 'expanded'}
          onChange={(checked) => onUpdateSettings({ showMonthlyBar: checked })}
        />
        <ToggleRow
          id="toggle-backdrop"
          label="Pratinjau Latar Desktop"
          checked={settings.backdrop === 'desktop'}
          onChange={(checked) =>
            onUpdateSettings({
              backdrop: (checked ? 'desktop' : 'clean') as BackdropMode,
            })
          }
        />
      </div>
    </aside>
  );
}

interface ToggleRowProps {
  id: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ id, label, checked, disabled, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <label
        htmlFor={id}
        className={`text-xs ${disabled ? 'text-slate-500' : 'text-slate-300 cursor-pointer'}`}
      >
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 disabled:opacity-50 ${
          checked ? 'bg-emerald-500' : 'bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </div>
  );
}
