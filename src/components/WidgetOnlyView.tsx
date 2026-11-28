import { ArrowLeft, PictureInPicture2 } from 'lucide-react';
import type { ContributionsResponse, WidgetSettings } from '../types/github';
import { DesktopWidgetCard } from './DesktopWidgetCard';

interface WidgetOnlyViewProps {
  data: ContributionsResponse | null;
  settings: WidgetSettings;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  secondsToNextRefresh: number | null;
  pipSupported: boolean;
  pipActive: boolean;
  onRefresh: () => void;
  onLoadSample: () => void;
  onExitWidgetMode: () => void;
  onOpenFloatingPip: () => void;
}

export function WidgetOnlyView({
  data,
  settings,
  isLoading,
  isRefreshing,
  error,
  secondsToNextRefresh,
  pipSupported,
  pipActive,
  onRefresh,
  onLoadSample,
  onExitWidgetMode,
  onOpenFloatingPip,
}: WidgetOnlyViewProps) {
  const isLightSurface = settings.surface === 'light';

  return (
    <main
      data-testid="widget-only-view"
      className={`group relative flex min-h-screen w-full items-center justify-center p-4 sm:p-6 transition-colors ${
        isLightSurface ? 'bg-[#EEF2F6]' : 'bg-[#090D12]'
      }`}
    >
      {/* Minimal hover-revealed studio controls */}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2 opacity-80 sm:opacity-35 transition-opacity duration-200 hover:opacity-100 focus-within:opacity-100">
        {pipSupported && (
          <button
            type="button"
            onClick={onOpenFloatingPip}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              isLightSurface
                ? 'border-slate-900/15 bg-white/90 text-slate-800 hover:bg-white'
                : 'border-white/15 bg-[#121821]/90 text-slate-200 hover:bg-[#19212D]'
            }`}
          >
            <PictureInPicture2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pipActive ? 'Tutup PiP' : 'Mengambang'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onExitWidgetMode}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
            isLightSurface
              ? 'border-slate-900/15 bg-white/90 text-slate-800 hover:bg-white'
              : 'border-white/15 bg-[#121821]/90 text-slate-200 hover:bg-[#19212D]'
          }`}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kembali ke Studio</span>
        </button>
      </div>

      <DesktopWidgetCard
        data={data}
        settings={settings}
        isLoading={isLoading}
        isRefreshing={isRefreshing}
        error={error}
        secondsToNextRefresh={secondsToNextRefresh}
        onRefresh={onRefresh}
        onLoadSample={onLoadSample}
        compactChrome
      />
    </main>
  );
}
