import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Monitor,
  PictureInPicture2,
  AppWindow,
} from 'lucide-react';
import type { WidgetSettings } from '../types/github';
import {
  buildWidgetUrl,
  generateStandaloneWidgetHtml,
  PALETTE_SWATCHES,
} from '../utils/widgetConfig';

const SURFACE_LABELS: Record<WidgetSettings['surface'], string> = {
  obsidian: 'Obsidian',
  graphite: 'Grafit',
  light: 'Terang',
};

interface InstallDesktopViewProps {
  settings: WidgetSettings;
  pipSupported: boolean;
  pipActive: boolean;
  canInstallPwa: boolean;
  onOpenFloatingPip: () => void;
  onTriggerPwaInstall: () => void;
  onEnterWidgetMode: () => void;
}

export function InstallDesktopView({
  settings,
  pipSupported,
  pipActive,
  canInstallPwa,
  onOpenFloatingPip,
  onTriggerPwaInstall,
  onEnterWidgetMode,
}: InstallDesktopViewProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [downloadedFile, setDownloadedFile] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const directWidgetUrl = buildWidgetUrl(origin, settings);
  const desktopCmd = 'cd desktop-widget && npm install && npm start';

  const handleCopyCmd = async () => {
    try {
      await navigator.clipboard.writeText(desktopCmd);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 2200);
    } catch {
      setCopiedCmd(false);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(directWidgetUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // Fallback selection copy
      const input = document.getElementById(
        'direct-widget-url-input',
      ) as HTMLInputElement | null;
      if (input) {
        input.select();
        document.execCommand('copy');
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2200);
      }
    }
  };

  const handleDownloadHtml = () => {
    const html = generateStandaloneWidgetHtml(settings, origin);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `commitpane-${settings.username}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
    setDownloadedFile(true);
    setTimeout(() => setDownloadedFile(false), 2500);
  };

  return (
    <div className="mx-auto max-w-[1040px] space-y-8 p-6 sm:p-8">
      {/* Page Header */}
      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-100">
          Pasang di Desktop Laptop
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">
          Pilih cara tercepat untuk menampilkan grafik kontribusi{' '}
          <span className="font-mono-tabular text-slate-200">@{settings.username}</span>{' '}
          langsung di desktop macOS, Windows, atau Linux Anda secara real-time.
        </p>
      </div>

      {/* Native Desktop Widget (No Browser / No Localhost) */}
      <section className="rounded-xl border border-emerald-500/30 bg-[#0F141B] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-base font-semibold text-slate-100">
              Widget Desktop Native (Tanpa Browser &amp; Tanpa Localhost)
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Folder <span className="font-mono-tabular text-slate-200">desktop-widget/</span> sudah disertakan di dalam proyek ini. Saat proyek dibuka di Google Antigravity atau laptop Anda, jalankan perintah berikut untuk memunculkan widget desktop transparan tanpa bingkai browser yang bisa digeser dan diklik kanan langsung di layar laptop:
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCmd}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-400"
          >
            {copiedCmd ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Perintah Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Salin Perintah</span>
              </>
            )}
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#090D12] px-3.5 py-2.5 font-mono-tabular text-xs text-emerald-300">
          <span>{desktopCmd}</span>
          <span className="text-slate-500">Build .exe / .dmg: npm run dist</span>
        </div>
      </section>

      {/* 2x2 Action Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Option 1: Always-on-Top Floating Window (Document PiP) */}
        <section className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0F141B] p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-slate-100">
                1. Jendela Mengambang (Always on Top)
              </h2>
              <PictureInPicture2 className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Lepaskan widget ke jendela kecil yang selalu berada di atas VS Code, terminal, atau aplikasi kerja lainnya di laptop Anda.
            </p>
            <ul className="mt-3 space-y-1 text-xs text-slate-400 list-disc list-inside">
              <li>Mendukung Chrome, Edge, dan Arc versi desktop terbaru.</li>
              <li>Tetap memperbarui data otomatis sesuai interval pilihan Anda.</li>
            </ul>
            {!pipSupported && (
              <p className="mt-2 text-xs text-amber-300/90">
                Browser saat ini belum mendukung Document Picture-in-Picture. Gunakan Chrome/Edge desktop atau buka Mode Widget.
              </p>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenFloatingPip}
              disabled={!pipSupported}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {pipActive ? 'Tutup Jendela Mengambang' : 'Buka Jendela Mengambang'}
            </button>
            <button
              type="button"
              onClick={onEnterWidgetMode}
              className="rounded-lg border border-white/[0.12] px-4 py-2 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.06]"
            >
              Buka Mode Widget
            </button>
          </div>
        </section>

        {/* Option 2: Install as Desktop App (PWA) */}
        <section className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0F141B] p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-slate-100">
                2. Aplikasi Desktop Tanpa Bilah Browser
              </h2>
              <AppWindow className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Pasang CommitPane sebagai jendela aplikasi mandiri di macOS Dock atau Windows Taskbar — otomatis terbuka langsung dalam tampilan widget bersih.
            </p>
            <ol className="mt-3 space-y-1 text-xs text-slate-400 list-decimal list-inside">
              <li>Buka CommitPane di Chrome, Edge, atau Brave pada laptop Anda.</li>
              <li>Klik ikon pasang di bilah alamat (atau menu Simpan &amp; Bagikan → Pasang).</li>
              <li>Ubah ukuran jendela agar pas di sudut desktop Anda.</li>
            </ol>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={canInstallPwa ? onTriggerPwaInstall : onEnterWidgetMode}
              className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-white"
            >
              {canInstallPwa
                ? 'Pasang Aplikasi Desktop Sekarang'
                : 'Pratinjau Jendela Mandiri'}
            </button>
          </div>
        </section>

        {/* Option 3: Direct Widget URL for Übersicht / Plash / Lively Wallpaper */}
        <section className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0F141B] p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-slate-100">
                3. URL Widget Langsung (Wallpaper &amp; Desktop Engine)
              </h2>
              <Monitor className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Tempel URL ini ke <strong className="font-medium text-slate-200">Lively Wallpaper</strong> (Windows),{' '}
              <strong className="font-medium text-slate-200">Plash</strong> /{' '}
              <strong className="font-medium text-slate-200">Übersicht</strong> (macOS), atau OBS untuk menempelkan widget langsung di wallpaper desktop.
            </p>
            <div className="mt-3">
              <label htmlFor="direct-widget-url-input" className="sr-only">
                URL Widget Langsung
              </label>
              <input
                id="direct-widget-url-input"
                type="text"
                readOnly
                value={directWidgetUrl}
                className="w-full rounded-lg border border-white/[0.10] bg-[#090D12] px-3 py-2 font-mono-tabular text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
              />
            </div>
          </div>

          <div className="mt-4">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] px-4 py-2 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.06]"
            >
              {copiedUrl ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>URL Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salin URL Widget</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Option 4: Download Standalone HTML Widget */}
        <section className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0F141B] p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-slate-100">
                4. Unduh File Widget Mandiri (.html)
              </h2>
              <Download className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Unduh satu file HTML ringan yang sudah dikonfigurasi untuk{' '}
              <span className="font-mono-tabular text-slate-200">@{settings.username}</span>{' '}
              dengan palet, tema, dan interval pembaruan pilihan Anda saat ini.
            </p>
            <div className="mt-3 text-xs text-slate-400">
              Permukaan: {SURFACE_LABELS[settings.surface]} · Palet: {PALETTE_SWATCHES[settings.palette].label} · Interval:{' '}
              {settings.refreshMinutes > 0 ? `${settings.refreshMinutes} mnt` : 'Manual'}
            </div>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] px-4 py-2 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.06]"
            >
              {downloadedFile ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>File Diunduh</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unduh Widget .html</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
