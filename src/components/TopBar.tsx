import React from 'react';
import { ArrowLeft, Moon, Sun } from 'lucide-react';

export type ActiveView = 'hub' | 'equation-breaker' | 'slope-sniper' | 'intersection-point';

interface TopBarProps {
  activeView: ActiveView;
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigate: (view: ActiveView, sectionId?: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  isDark,
  onToggleTheme,
  onNavigate,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('hub')}
          className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 hover:text-blue-600 dark:hover:text-cyan-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-cyan-400 rounded"
        >
          Math 1 Arcade
        </button>

        {/* Zone 2: Scalable hub navigation (no per-game links) */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
          <button
            type="button"
            onClick={() => onNavigate('hub', 'games-catalog')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-cyan-400 ${
              activeView === 'hub'
                ? 'border-blue-600 text-slate-900 dark:border-cyan-400 dark:text-white'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300 dark:hover:text-white dark:hover:border-slate-700'
            }`}
          >
            All Games
          </button>
          <button
            type="button"
            onClick={() => onNavigate('hub', 'how-it-works')}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300 dark:hover:text-white dark:hover:border-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-cyan-400"
          >
            How It Works
          </button>
        </nav>

        {/* Zone 3: Back to Hub (when in-game) + Dark Mode Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          {activeView !== 'hub' && (
            <button
              type="button"
              onClick={() => onNavigate('hub')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>All Games</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-cyan-300 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-cyan-400"
          >
            {isDark ? (
              <>
                <Sun className="w-4 h-4 text-amber-300" aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-600" aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
