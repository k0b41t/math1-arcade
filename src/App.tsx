/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { TopBar, type ActiveView } from './components/TopBar';
import { ArcadeHub } from './components/ArcadeHub';
import { EquationBreaker } from './components/EquationBreaker';
import { SlopeSniper } from './components/SlopeSniper';
import { IntersectionPoint } from './components/IntersectionPoint';

const THEME_STORAGE_KEY = 'math1_arcade_theme';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('hub');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // ignore storage errors
    }
    return false;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  // Equation Breaker stats
  const [ebStreak, setEbStreak] = useState(0);
  const [ebBestStreak, setEbBestStreak] = useState(0);
  const [ebTotalSolved, setEbTotalSolved] = useState(0);

  // Slope Sniper stats
  const [ssStreak, setSsStreak] = useState(0);
  const [ssBestStreak, setSsBestStreak] = useState(0);
  const [ssTotalSolved, setSsTotalSolved] = useState(0);

  // Orbital Defense stats
  const [ipStreak, setIpStreak] = useState(0);
  const [ipBestStreak, setIpBestStreak] = useState(0);
  const [ipTotalSolved, setIpTotalSolved] = useState(0);

  const handleNavigate = (view: ActiveView, sectionId?: string) => {
    setActiveView(view);
    if (sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleEbSolved = (hadError: boolean) => {
    setEbTotalSolved((prev) => prev + 1);
    if (!hadError) {
      setEbStreak((prev) => {
        const next = prev + 1;
        setEbBestStreak((best) => Math.max(best, next));
        return next;
      });
    }
  };

  const handleSsSolved = (hadMiss: boolean) => {
    setSsTotalSolved((prev) => prev + 1);
    if (!hadMiss) {
      setSsStreak((prev) => {
        const next = prev + 1;
        setSsBestStreak((best) => Math.max(best, next));
        return next;
      });
    }
  };

  const handleIpSolved = (hadError: boolean) => {
    setIpTotalSolved((prev) => prev + 1);
    if (!hadError) {
      setIpStreak((prev) => {
        const next = prev + 1;
        setIpBestStreak((best) => Math.max(best, next));
        return next;
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-slate-900 dark:bg-[#070D1A] dark:text-slate-100 transition-colors">
      <TopBar
        activeView={activeView}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onNavigate={handleNavigate}
      />

      <div className="flex-1">
        {activeView === 'hub' ? (
          <ArcadeHub
            bestStreak={Math.max(ebBestStreak, ssBestStreak, ipBestStreak)}
            totalSolved={ebTotalSolved + ssTotalSolved + ipTotalSolved}
            onLaunchEquationBreaker={() => handleNavigate('equation-breaker')}
            onLaunchSlopeSniper={() => handleNavigate('slope-sniper')}
            onLaunchIntersectionPoint={() => handleNavigate('intersection-point')}
          />
        ) : activeView === 'equation-breaker' ? (
          <EquationBreaker
            streak={ebStreak}
            bestStreak={ebBestStreak}
            totalSolved={ebTotalSolved}
            onProblemSolved={handleEbSolved}
            onAlgebraError={() => setEbStreak(0)}
          />
        ) : activeView === 'slope-sniper' ? (
          <SlopeSniper
            streak={ssStreak}
            bestStreak={ssBestStreak}
            totalSolved={ssTotalSolved}
            isDark={isDark}
            onProblemSolved={handleSsSolved}
            onShotMissed={() => setSsStreak(0)}
          />
        ) : (
          <IntersectionPoint
            streak={ipStreak}
            bestStreak={ipBestStreak}
            totalSolved={ipTotalSolved}
            onProblemSolved={handleIpSolved}
            onSystemMissed={() => setIpStreak(0)}
          />
        )}
      </div>

      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950 transition-colors">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>Math 1 Arcade v1.6 · California Common Core High School Math 1</span>
          <span>Standards A-REI.B.3 · F-IF.B.4 · F-LE.A.2 · A-REI.C.6</span>
        </div>
      </footer>
    </div>
  );
}
