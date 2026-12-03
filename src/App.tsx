/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { TopBar, type ActiveView } from './components/TopBar';
import { ArcadeHub } from './components/ArcadeHub';
import { EquationBreaker } from './components/EquationBreaker';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('hub');
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [totalSolved, setTotalSolved] = useState(0);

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

  const handleProblemSolved = (hadError: boolean) => {
    setTotalSolved((prev) => prev + 1);
    if (!hadError) {
      setStreak((prev) => {
        const next = prev + 1;
        setBestStreak((best) => Math.max(best, next));
        return next;
      });
    }
  };

  const handleAlgebraError = () => {
    setStreak(0);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-slate-900">
      <TopBar activeView={activeView} onNavigate={handleNavigate} />

      <div className="flex-1">
        {activeView === 'hub' ? (
          <ArcadeHub
            bestStreak={bestStreak}
            totalSolved={totalSolved}
            onLaunchEquationBreaker={() => handleNavigate('equation-breaker')}
          />
        ) : (
          <EquationBreaker
            streak={streak}
            bestStreak={bestStreak}
            totalSolved={totalSolved}
            onProblemSolved={handleProblemSolved}
            onAlgebraError={handleAlgebraError}
          />
        )}
      </div>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>Math 1 Arcade v1.2 · California Common Core High School Math 1</span>
          <span>Standard A-REI.B.3 · Step-by-Step Linear Equation Practice</span>
        </div>
      </footer>
    </div>
  );
}
