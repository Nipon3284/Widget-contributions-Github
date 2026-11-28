import type { ReactNode } from 'react';

export type StudioTab = 'preview' | 'analytics' | 'install';

interface TopBarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  onEnterWidgetMode: () => void;
}

const NAV_ITEMS: { id: StudioTab; label: string }[] = [
  { id: 'preview', label: 'Pratinjau' },
  { id: 'analytics', label: 'Statistik' },
  { id: 'install', label: 'Pasang di Laptop' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onEnterWidgetMode,
}: TopBarProps): ReactNode {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-white/[0.08] bg-[#0B0F14]/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-5 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('preview')}
          className="font-display text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 rounded"
        >
          CommitPane
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`relative py-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 rounded ${
                  isActive
                    ? 'text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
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

        {/* Zone 3: Single primary CTA button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onEnterWidgetMode}
            className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80"
          >
            Mode Widget
          </button>
        </div>
      </div>
    </header>
  );
}
