import React, { useState } from 'react';
import { ArrowRight, BookOpen, Calculator, CheckCircle2, Compass, Layers, Scale } from 'lucide-react';

interface ArcadeHubProps {
  bestStreak: number;
  totalSolved: number;
  onLaunchEquationBreaker: () => void;
  onLaunchSlopeSniper: () => void;
  onLaunchIntersectionPoint: () => void;
}

export const ArcadeHub: React.FC<ArcadeHubProps> = ({
  bestStreak,
  totalSolved,
  onLaunchEquationBreaker,
  onLaunchSlopeSniper,
  onLaunchIntersectionPoint,
}) => {
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const handleImgError = (key: string) => {
    setImgErrors((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <main className="pb-20">
      {/* Hero Section */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 drafting-grid transition-colors">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-sm font-medium text-blue-600 dark:text-cyan-400 mb-3">
              California Common Core High School Math 1 · A-REI.B.3 · F-IF.B.4 · F-LE.A.2 ·
              A-REI.C.6
            </p>
            <h1
              className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.1] mb-5"
              style={{ textWrap: 'balance' }}
            >
              Master Math 1 Equations, Linear Functions, and Systems Step by Step
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mb-8">
              Build lasting algebraic fluency across three interactive games. Balance multi-step
              equations, calibrate slope and y-intercept lasers, and lock onto linear system
              intersections by graphing, substitution, or elimination.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onLaunchEquationBreaker}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 dark:bg-cyan-400 dark:text-slate-950 dark:hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
              >
                <span>Play Equation Breaker</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <a
                href="#games-catalog"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Browse All 3 Games
              </a>
            </div>

            {totalSolved > 0 && (
              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex items-center gap-6 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
                <span>
                  Total Solved:{' '}
                  <strong className="text-slate-900 dark:text-white font-mono">{totalSolved}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span>
                  Best Streak:{' '}
                  <strong className="text-slate-900 dark:text-white font-mono">{bestStreak}</strong>
                </span>
              </div>
            )}
          </div>

          {/* Right Column: Live Worked Algebraic Progression Preview */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-slate-900 text-slate-100 rounded-xl p-6 sm:p-7 border border-slate-800 dark:border-cyan-500/30">
            <div>
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <span className="text-xs font-medium tracking-wide text-slate-300">
                  Sample Proof · Equation Breaker
                </span>
                <span className="font-mono text-xs text-emerald-400">A-REI.B.3</span>
              </div>

              <div className="mt-5 space-y-3 font-mono text-sm sm:text-base tabular-nums">
                <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-800/80">
                  <span className="text-white font-semibold">3(2x - 4) + 5 = 2x + 9</span>
                  <span className="text-xs text-slate-400 shrink-0">Start</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-800/80">
                  <span className="text-slate-200">6x - 12 + 5 = 2x + 9</span>
                  <span className="text-xs text-blue-400 dark:text-cyan-400 shrink-0">
                    Distribute 3
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-800/80">
                  <span className="text-slate-200">6x - 7 = 2x + 9</span>
                  <span className="text-xs text-blue-400 dark:text-cyan-400 shrink-0">Combine</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-800/80">
                  <span className="text-slate-200">4x - 7 = 9</span>
                  <span className="text-xs text-amber-400 shrink-0">- 2x both sides</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-800/80">
                  <span className="text-slate-200">4x = 16</span>
                  <span className="text-xs text-amber-400 shrink-0">+ 7 both sides</span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-2">
                  <span className="text-emerald-400 font-bold text-lg">x = 4</span>
                  <span className="text-xs text-emerald-400 shrink-0">÷ 4 both sides</span>
                </div>
              </div>
            </div>

            <p className="mt-6 text-xs text-slate-400 leading-relaxed">
              Every module pairs immediate step-by-step error feedback with Gemini tutor hints that
              guide your next move without spoiling the answer.
            </p>
          </div>
        </div>
      </section>

      {/* Game Modules Grid */}
      <section id="games-catalog" className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Arcade Modules
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1">
              Choose an interactive Math 1 challenge to begin practicing.
            </p>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            3 Playable Modules · Full Math 1 Core Suite
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Playable Equation Breaker */}
          <article className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col transition-colors">
            <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 relative overflow-hidden">
              {!imgErrors['breaker'] ? (
                <img
                  src="/src/assets/images/card_equation_breaker_1796318513961.jpg"
                  alt="Balance scale and fractured parentheses illustration for Equation Breaker"
                  referrerPolicy="no-referrer"
                  onError={() => handleImgError('breaker')}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 p-6">
                  <Scale className="w-10 h-10 text-blue-600 dark:text-cyan-400 mb-2" aria-hidden="true" />
                  <span className="font-mono text-sm font-semibold">3(2x - 4) + 5 = 2x + 9</span>
                </div>
              )}
            </div>

            <div className="p-6 flex flex-col flex-1">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Playable Now
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">A-REI.B.3</span>
              </div>

              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-2">
                Equation Breaker: Multi-Step Equations
              </h3>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6 flex-1">
                Tackle equations with distribution, like terms, and variables on both sides by
                selecting each inverse operation step-by-step.
              </p>

              <button
                type="button"
                onClick={onLaunchEquationBreaker}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 dark:bg-cyan-400 dark:text-slate-950 dark:hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
              >
                <span>Play Now</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* Card 2: Playable Slope Sniper (Linear Functions) */}
          <article className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col transition-colors">
            <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 relative overflow-hidden">
              {!imgErrors['linear'] ? (
                <img
                  src="/src/assets/images/card_linear_functions_1796318514009.jpg"
                  alt="Isometric slope staircase illustration for Slope Sniper"
                  referrerPolicy="no-referrer"
                  onError={() => handleImgError('linear')}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 p-6">
                  <Compass className="w-10 h-10 text-blue-600 dark:text-cyan-400 mb-2" aria-hidden="true" />
                  <span className="font-mono text-sm font-semibold">y = mx + b</span>
                </div>
              )}
            </div>

            <div className="p-6 flex flex-col flex-1">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Playable Now
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">F-IF.B.4 · F-LE.A.2</span>
              </div>

              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-2">
                Slope Sniper: Linear Functions
              </h3>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6 flex-1">
                Dial in slope (m) via rise and run and y-intercept (b) to fire laser lines through
                target coordinates while avoiding red hazards.
              </p>

              <button
                type="button"
                onClick={onLaunchSlopeSniper}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 dark:bg-cyan-400 dark:text-slate-950 dark:hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
              >
                <span>Play Now</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* Card 3: Playable Orbital Defense (Systems of Equations) */}
          <article className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col transition-colors">
            <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 relative overflow-hidden">
              {!imgErrors['systems'] ? (
                <img
                  src="/src/assets/images/card_systems_equations_1796318514397.jpg"
                  alt="Intersecting coordinate trajectories illustration for Orbital Defense"
                  referrerPolicy="no-referrer"
                  onError={() => handleImgError('systems')}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 p-6">
                  <Layers className="w-10 h-10 text-blue-600 dark:text-cyan-400 mb-2" aria-hidden="true" />
                  <span className="font-mono text-sm font-semibold">y = 2x + 1, x + y = 7</span>
                </div>
              )}
            </div>

            <div className="p-6 flex flex-col flex-1">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Playable Now
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">A-REI.C.6</span>
              </div>

              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-2">
                Orbital Defense: Systems of Equations
              </h3>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6 flex-1">
                Defend the tactical radar grid by triangulating crossfire lasers onto cloaked enemy
                drones, solving algebraic systems, and jamming parallel or overlapping anomalies.
              </p>

              <button
                type="button"
                onClick={onLaunchIntersectionPoint}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 dark:bg-cyan-400 dark:text-slate-950 dark:hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
              >
                <span>Play Now</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Standards & How It Works Section */}
      <section id="standards" className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-16">
        <div className="border-t border-slate-200 dark:border-slate-800 pt-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-cyan-400 mb-2">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>California Common Core Alignment</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-3">
              Built for High School Math 1
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Covers multi-step linear equations (<span className="font-mono">A-REI.B.3</span>),
              linear functions (<span className="font-mono">F-IF.B.4</span> &amp;{' '}
              <span className="font-mono">F-LE.A.2</span>), and systems of two linear equations (
              <span className="font-mono">A-REI.C.6</span>).
            </p>
          </div>

          <div id="how-it-works" className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white mb-2">
                <Calculator className="w-4 h-4 text-blue-600 dark:text-cyan-400" aria-hidden="true" />
                <span>01. Step-by-Step Moves</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Practice inverse operations, rise/run slope calibration, and algebraic
                substitution or elimination rather than guessing.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white mb-2">
                <Scale className="w-4 h-4 text-blue-600 dark:text-cyan-400" aria-hidden="true" />
                <span>02. Visual Diagnostics</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Every submission renders immediate error coaching, rise/run triangles, or plotted
                intersecting and parallel lines on the coordinate grid.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white mb-2">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>03. Streaks &amp; AI Hints</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Build error-free streaks across difficulty modes and call the Gemini tutor whenever
                you want a nudge without giving away the answer.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
