import React, { useState } from 'react';
import { ArrowRight, BookOpen, Calculator, CheckCircle2, Compass, Layers, Lock, Scale, X } from 'lucide-react';

interface ArcadeHubProps {
  bestStreak: number;
  totalSolved: number;
  onLaunchEquationBreaker: () => void;
}

interface ComingSoonModule {
  id: string;
  title: string;
  standard: string;
  topic: string;
  summary: string;
  mechanics: string[];
}

const COMING_SOON_DETAILS: Record<string, ComingSoonModule> = {
  systems: {
    id: 'systems',
    title: 'Systems of Equations',
    standard: 'CA CCSS A-REI.C.6',
    topic: 'Substitution & Elimination',
    summary:
      'Solve pairs of linear equations simultaneously by choosing when to substitute expressions or scale and add equations to eliminate a variable.',
    mechanics: [
      'Interactive elimination multiplier controls for matching coefficients',
      'Side-by-side coordinate intersection visualizer',
      'Step-by-step ordered pair verification for (x, y)',
    ],
  },
  linear: {
    id: 'linear',
    title: 'Linear Functions',
    standard: 'CA CCSS F-IF.B.4 & F-LE.A.2',
    topic: 'Slope-Intercept & Rate of Change',
    summary:
      'Connect algebraic equations y = mx + b directly to rise-over-run slope triangles, intercepts, and real-world rate-of-change models.',
    mechanics: [
      'Interactive slope triangle builder on a live coordinate plane',
      'Convert freely between standard form, point-slope, and slope-intercept',
      'Compare parallel and perpendicular lines dynamically',
    ],
  },
};

export const ArcadeHub: React.FC<ArcadeHubProps> = ({
  bestStreak,
  totalSolved,
  onLaunchEquationBreaker,
}) => {
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [previewModule, setPreviewModule] = useState<ComingSoonModule | null>(null);

  const handleImgError = (key: string) => {
    setImgErrors((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <main className="pb-20">
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white drafting-grid">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-sm font-medium text-blue-600 mb-3">
              California Common Core High School Math 1 · Standard A-REI.B.3
            </p>
            <h1
              className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] mb-5"
              style={{ textWrap: 'balance' }}
            >
              Master Multi-Step Equations One Balanced Move at a Time
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mb-8">
              Build real algebraic fluency instead of guessing final numbers. Distribute parentheses,
              combine like terms, and apply inverse operations to both sides step-by-step until the
              variable stands alone.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onLaunchEquationBreaker}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <span>Play Equation Breaker</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <a
                href="#games-catalog"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Explore Arcade Modules
              </a>
            </div>

            {totalSolved > 0 && (
              <div className="mt-8 pt-6 border-t border-slate-200 flex items-center gap-6 text-sm text-slate-600 tabular-nums">
                <span>
                  Equations Solved: <strong className="text-slate-900 font-mono">{totalSolved}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  Best Streak: <strong className="text-slate-900 font-mono">{bestStreak}</strong>
                </span>
              </div>
            )}
          </div>

          {/* Right Column: Live Worked Algebraic Progression Preview */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-slate-900 text-slate-100 rounded-xl p-6 sm:p-7 border border-slate-800">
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
                  <span className="text-xs text-blue-400 shrink-0">Distribute 3</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-800/80">
                  <span className="text-slate-200">6x - 7 = 2x + 9</span>
                  <span className="text-xs text-blue-400 shrink-0">Combine</span>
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
              Every move applies symmetrically to both sides of the equals sign, with instant error
              coaching and AI tutor hints whenever you need a nudge.
            </p>
          </div>
        </div>
      </section>

      {/* Game Modules Grid */}
      <section id="games-catalog" className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Arcade Modules
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-1">
              Select an interactive Math 1 challenge to begin practicing.
            </p>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            1 Playable Module · 2 Upcoming Modules
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Playable Equation Breaker */}
          <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] bg-slate-100 border-b border-slate-200 relative overflow-hidden">
              {!imgErrors['breaker'] ? (
                <img
                  src="/src/assets/images/card_equation_breaker_1796318513961.jpg"
                  alt="Balance scale and fractured parentheses illustration for Equation Breaker"
                  referrerPolicy="no-referrer"
                  onError={() => handleImgError('breaker')}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-600 p-6">
                  <Scale className="w-10 h-10 text-blue-600 mb-2" aria-hidden="true" />
                  <span className="font-mono text-sm font-semibold">3(2x - 4) + 5 = 2x + 9</span>
                </div>
              )}
            </div>

            <div className="p-6 flex flex-col flex-1">
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                <span className="font-semibold text-emerald-700">Playable Now</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">A-REI.B.3</span>
              </div>

              <h3 className="font-display text-xl font-bold text-slate-900 mb-2">
                Equation Breaker: Multi-Step Equations
              </h3>

              <p className="text-sm text-slate-600 leading-relaxed mb-6 flex-1">
                Tackle equations with distribution, like terms, and variables on both sides by
                selecting each inverse operation step-by-step.
              </p>

              <button
                type="button"
                onClick={onLaunchEquationBreaker}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <span>Play Now</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* Card 2: Coming Soon - Systems of Equations */}
          <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] bg-slate-100 border-b border-slate-200 relative overflow-hidden">
              {!imgErrors['systems'] ? (
                <img
                  src="/src/assets/images/card_systems_equations_1796318514397.jpg"
                  alt="Intersecting coordinate trajectories illustration for Systems of Equations"
                  referrerPolicy="no-referrer"
                  onError={() => handleImgError('systems')}
                  className="w-full h-full object-cover opacity-85 saturate-75"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-500 p-6">
                  <Layers className="w-10 h-10 text-slate-500 mb-2" aria-hidden="true" />
                  <span className="font-mono text-sm">y = 2x + 1, x + y = 7</span>
                </div>
              )}
            </div>

            <div className="p-6 flex flex-col flex-1">
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  Coming Soon
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">A-REI.C.6</span>
              </div>

              <h3 className="font-display text-xl font-bold text-slate-900 mb-2">
                Systems of Equations
              </h3>

              <p className="text-sm text-slate-600 leading-relaxed mb-6 flex-1">
                Eliminate variables, substitute expressions, and pinpoint exact coordinate
                intersections across two-equation challenges.
              </p>

              <button
                type="button"
                onClick={() => setPreviewModule(COMING_SOON_DETAILS.systems)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Preview Module Plan
              </button>
            </div>
          </article>

          {/* Card 3: Coming Soon - Linear Functions */}
          <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] bg-slate-100 border-b border-slate-200 relative overflow-hidden">
              {!imgErrors['linear'] ? (
                <img
                  src="/src/assets/images/card_linear_functions_1796318514009.jpg"
                  alt="Isometric slope staircase illustration for Linear Functions"
                  referrerPolicy="no-referrer"
                  onError={() => handleImgError('linear')}
                  className="w-full h-full object-cover opacity-85 saturate-75"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-500 p-6">
                  <Compass className="w-10 h-10 text-slate-500 mb-2" aria-hidden="true" />
                  <span className="font-mono text-sm">f(x) = mx + b</span>
                </div>
              )}
            </div>

            <div className="p-6 flex flex-col flex-1">
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  Coming Soon
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">F-IF.B.4</span>
              </div>

              <h3 className="font-display text-xl font-bold text-slate-900 mb-2">
                Linear Functions
              </h3>

              <p className="text-sm text-slate-600 leading-relaxed mb-6 flex-1">
                Construct slope triangles, track y-intercepts, and translate tables and graphs into
                precise linear function rules.
              </p>

              <button
                type="button"
                onClick={() => setPreviewModule(COMING_SOON_DETAILS.linear)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Preview Module Plan
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Standards & How It Works Section */}
      <section id="standards" className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-16">
        <div className="border-t border-slate-200 pt-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600 mb-2">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>California Common Core Alignment</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900 mb-3">
              Built for Standard A-REI.B.3
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              &ldquo;Solve linear equations and inequalities in one variable, including equations
              with coefficients represented by letters.&rdquo; Equation Breaker reinforces the
              structural properties of equality rather than shortcut guessing.
            </p>
          </div>

          <div id="how-it-works" className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-2">
                <Calculator className="w-4 h-4 text-blue-600" aria-hidden="true" />
                <span>01. Simplify Sides</span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Start by distributing factors across parentheses, then combine like variable and
                constant terms on each side independently.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-2">
                <Scale className="w-4 h-4 text-blue-600" aria-hidden="true" />
                <span>02. Apply Inverses</span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Select +, -, ×, or ÷ and choose the term to apply to both sides. Wrong moves trigger
                immediate step-by-step error explanations.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>03. Verify & Streak</span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Keep your error-free streak alive, ask the Gemini Tutor Hint for a nudge without
                spoiling x, and verify LHS equals RHS.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Coming Soon Preview Modal */}
      {previewModule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <p className="text-xs font-medium text-slate-500 mb-1">
                  Coming Soon · <span className="font-mono">{previewModule.standard}</span> ·{' '}
                  {previewModule.topic}
                </p>
                <h3 id="preview-modal-title" className="font-display text-2xl font-bold text-slate-900">
                  {previewModule.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModule(null)}
                aria-label="Close preview"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed mb-5">{previewModule.summary}</p>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-6">
              <p className="text-xs font-semibold text-slate-700 mb-2.5">Planned Gameplay Features</p>
              <ul className="space-y-2 text-sm text-slate-700">
                {previewModule.mechanics.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPreviewModule(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewModule(null);
                  onLaunchEquationBreaker();
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Play Equation Breaker Instead
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
