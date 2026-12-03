import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  applyStep,
  createSignatureProblem,
  formatEquation,
  formatSide,
  generateEquation,
  getAvailableActionLabels,
  getNetLinear,
  getSuggestedTerms,
  hasDistribution,
  hasLikeTerms,
  type DifficultyLevel,
  type EquationState,
  type GeneratedProblem,
  type OperationKind,
  type StepRecord,
} from '../lib/algebraEngine';
import { playErrorSound, playSolvedSound, playStepSound } from '../lib/soundFx';

interface EquationBreakerProps {
  streak: number;
  bestStreak: number;
  totalSolved: number;
  onProblemSolved: (hadError: boolean) => void;
  onAlgebraError: () => void;
}

type FeedbackState =
  | {
      kind: 'success' | 'error' | 'info';
      title: string;
      message: string;
    }
  | null;

type InverseOpType = 'add' | 'subtract' | 'multiply' | 'divide';

const OP_LABELS: Record<InverseOpType, { symbol: string; label: string; preposition: string }> = {
  add: { symbol: '+', label: 'Add', preposition: 'to' },
  subtract: { symbol: '-', label: 'Subtract', preposition: 'from' },
  multiply: { symbol: '×', label: 'Multiply', preposition: 'by' },
  divide: { symbol: '÷', label: 'Divide', preposition: 'by' },
};

export const EquationBreaker: React.FC<EquationBreakerProps> = ({
  streak,
  bestStreak,
  totalSolved,
  onProblemSolved,
  onAlgebraError,
}) => {
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('standard');
  const [problem, setProblem] = useState<GeneratedProblem>(() => createSignatureProblem());
  const [currentState, setCurrentState] = useState<EquationState>(() => problem.initialState);
  const [history, setHistory] = useState<StepRecord[]>([]);
  const [solved, setSolved] = useState(false);
  const [solvedValue, setSolvedValue] = useState<number | null>(null);
  const [hadErrorThisRound, setHadErrorThisRound] = useState(false);

  const [selectedOp, setSelectedOp] = useState<InverseOpType>('subtract');
  const [customTerm, setCustomTerm] = useState('');
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [lastErrorText, setLastErrorText] = useState<string | null>(null);

  const [hintText, setHintText] = useState<string | null>(null);
  const [hintError, setHintError] = useState<string | null>(null);
  const [hintLoading, setHintLoading] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);

  const originalEqStr = useMemo(() => formatEquation(problem.initialState), [problem]);
  const currentEqStr = useMemo(() => formatEquation(currentState), [currentState]);
  const suggestedTerms = useMemo(() => getSuggestedTerms(currentState), [currentState]);

  const leftSideStr = useMemo(() => formatSide(currentState.left), [currentState.left]);
  const rightSideStr = useMemo(() => formatSide(currentState.right), [currentState.right]);

  const canDistribute = hasDistribution(currentState.left) || hasDistribution(currentState.right);
  const canCombine =
    (!hasDistribution(currentState.left) && hasLikeTerms(currentState.left)) ||
    (!hasDistribution(currentState.right) && hasLikeTerms(currentState.right));

  const startNewProblem = (targetDifficulty: DifficultyLevel = difficulty) => {
    const next = generateEquation(targetDifficulty, originalEqStr);
    setProblem(next);
    setCurrentState(next.initialState);
    setHistory([]);
    setSolved(false);
    setSolvedValue(null);
    setHadErrorThisRound(false);
    setCustomTerm('');
    setFeedback(null);
    setLastErrorText(null);
    setHintText(null);
    setHintError(null);
  };

  const handleDifficultyChange = (nextDiff: DifficultyLevel) => {
    setDifficulty(nextDiff);
    startNewProblem(nextDiff);
  };

  const handleResetCurrent = () => {
    setCurrentState(problem.initialState);
    setHistory([]);
    setSolved(false);
    setSolvedValue(null);
    setCustomTerm('');
    setFeedback({
      kind: 'info',
      title: 'Equation reset',
      message: 'Returned to the original equation so you can try a fresh approach.',
    });
    setLastErrorText(null);
    setHintText(null);
    setHintError(null);
  };

  const executeOperation = (op: OperationKind, termValue = '') => {
    if (solved) return;

    const result = applyStep(currentState, op, termValue);

    if (!result.valid) {
      playErrorSound(soundEnabled);
      setHadErrorThisRound(true);
      onAlgebraError();
      setLastErrorText(`${result.feedbackTitle}: ${result.feedbackMessage}`);
      setFeedback({
        kind: 'error',
        title: result.feedbackTitle,
        message: result.feedbackMessage,
      });
      return;
    }

    const resultingEq = formatEquation(result.nextState);
    setCurrentState(result.nextState);
    setHistory((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        operationLabel: result.operationLabel,
        bothSidesBadge: result.bothSidesBadge,
        resultingEquation: resultingEq,
      },
    ]);
    setCustomTerm('');
    setLastErrorText(null);
    setHintText(null);
    setHintError(null);

    if (result.solved) {
      playSolvedSound(soundEnabled);
      setSolved(true);
      setSolvedValue(result.solvedValue);
      onProblemSolved(hadErrorThisRound);
      setFeedback({
        kind: 'success',
        title: result.feedbackTitle,
        message: result.feedbackMessage,
      });
    } else {
      playStepSound(soundEnabled);
      setFeedback({
        kind: 'success',
        title: result.feedbackTitle,
        message: result.feedbackMessage,
      });
    }
  };

  const handleApplyInverse = (termOverride?: string) => {
    const termToUse = (termOverride ?? customTerm).trim();
    if (!termToUse) {
      setFeedback({
        kind: 'error',
        title: 'Choose a term first',
        message: 'Click one of the quick-pick terms or type a number/variable term such as 2x or 7.',
      });
      return;
    }
    executeOperation(selectedOp, termToUse);
  };

  const handleRequestHint = async () => {
    if (solved || hintLoading) return;
    setHintLoading(true);
    setHintError(null);

    try {
      const response = await fetch('/api/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalEquation: originalEqStr,
          currentEquation: currentEqStr,
          stepsTaken: history.map((h) => `${h.operationLabel} => ${h.resultingEquation}`),
          lastError: lastErrorText,
          availableActions: getAvailableActionLabels(currentState),
        }),
      });

      const data = (await response.json()) as { hint?: string; error?: string };
      if (!response.ok || !data.hint) {
        setHintError(data.error || 'Could not retrieve a hint right now. Please try again.');
        return;
      }

      setHintText(data.hint);
    } catch {
      setHintError('Network error while contacting the Gemini tutor service.');
    } finally {
      setHintLoading(false);
    }
  };

  // Compute verification values when solved
  const verificationCheck = useMemo(() => {
    if (!solved || solvedValue === null) return null;
    const leftNet = getNetLinear(problem.initialState.left);
    const rightNet = getNetLinear(problem.initialState.right);
    const leftVal = leftNet.xCoeff * solvedValue + leftNet.constant;
    const rightVal = rightNet.xCoeff * solvedValue + rightNet.constant;
    return { leftVal, rightVal, matches: leftVal === rightVal };
  }, [solved, solvedValue, problem]);

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
      {/* Top Game Toolbar / Unobtrusive HUD */}
      <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 sm:px-6 py-4 mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 transition-colors">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Equation Breaker
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono text-slate-700 dark:text-cyan-300">
                {problem.standardCode}
              </span>{' '}
              · {problem.skillsTested.join(' · ')}
            </p>
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800"
            role="group"
            aria-label="Difficulty level"
          >
            {(
              [
                { id: 'warmup', label: 'Warm-Up' },
                { id: 'standard', label: 'Standard' },
                { id: 'master', label: 'Master' },
              ] as const
            ).map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => handleDifficultyChange(tier.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  difficulty === tier.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-cyan-400 dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tier.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Metrics & Controls */}
        <div className="flex flex-wrap items-center gap-5 sm:gap-6">
          <div className="flex items-center gap-4 text-sm tabular-nums">
            <div className="flex items-center gap-1.5">
              <Flame
                className={`w-4 h-4 ${
                  streak > 0 ? 'text-amber-500 dark:text-amber-400' : 'text-slate-400 dark:text-slate-600'
                }`}
                aria-hidden="true"
              />
              <span className="text-slate-500 dark:text-slate-400">Streak</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">{streak}</span>
            </div>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">Best</span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                {bestStreak}
              </span>
            </div>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">Solved</span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                {totalSolved}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="p-2 text-slate-600 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => startNewProblem(difficulty)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 dark:text-slate-200 dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              New Equation
            </button>
          </div>
        </div>
      </div>

      {/* Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Interactive Algebraic Stage & Proof Ledger */}
        <section className="lg:col-span-7 space-y-5">
          {/* Active Equation Stage */}
          <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 drafting-grid transition-colors">
            <div className="flex items-center justify-between gap-4 mb-6">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {solved ? 'Solution Reached' : `Active Equation · Step ${history.length + 1}`}
              </span>
              {!solved && history.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetCurrent}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset Problem</span>
                </button>
              )}
            </div>

            {/* Balance Display */}
            <div
              className={`rounded-xl border px-4 sm:px-6 py-7 transition-colors ${
                solved
                  ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/50 dark:border-emerald-500/50'
                  : 'bg-slate-900 border-slate-800 dark:bg-[#070D1A] dark:border-slate-700 text-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5 font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
                <span className={solved ? 'text-emerald-950 dark:text-emerald-100' : 'text-white'}>
                  {leftSideStr}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-xl sm:text-2xl ${
                    solved
                      ? 'bg-emerald-200/70 text-emerald-900 dark:bg-emerald-900/70 dark:text-emerald-300'
                      : 'bg-slate-800 text-blue-400 dark:text-cyan-400'
                  }`}
                >
                  =
                </span>
                <span className={solved ? 'text-emerald-950 dark:text-emerald-100' : 'text-white'}>
                  {rightSideStr}
                </span>
              </div>

              {/* Balance Fulcrum Indicator */}
              <div className="mt-5 flex items-center justify-center">
                <div className="w-full max-w-sm flex flex-col items-center">
                  <div
                    className={`w-full h-1 rounded-full ${
                      solved ? 'bg-emerald-400' : 'bg-slate-700'
                    }`}
                  />
                  <div
                    className={`w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-b-[10px] rotate-180 mt-0.5 ${
                      solved ? 'border-b-emerald-500' : 'border-b-blue-500 dark:border-b-cyan-400'
                    }`}
                  />
                  <span
                    className={`mt-1.5 text-[11px] font-medium ${
                      solved ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {solved
                      ? `Isolated · x = ${solvedValue}`
                      : 'Keep both sides balanced on every inverse step'}
                  </span>
                </div>
              </div>
            </div>

            {/* Verification & Next Action when Solved */}
            {solved && verificationCheck && (
              <div className="mt-5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-500/40 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-200 mb-1">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-700 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>VERIFIED · x = {solvedValue}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 font-mono tabular-nums">
                    Check in {originalEqStr}: LHS = {verificationCheck.leftVal}, RHS ={' '}
                    {verificationCheck.rightVal}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startNewProblem(difficulty)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 dark:bg-emerald-400 dark:text-slate-950 dark:hover:bg-emerald-300 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Next Equation</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Immediate Feedback Callout (non-hue-only: explicit icon + state label) */}
            {feedback && !solved && (
              <div
                role="status"
                aria-live="polite"
                className={`mt-5 rounded-xl border p-4 flex items-start gap-3 ${
                  feedback.kind === 'error'
                    ? 'bg-red-50 border-red-200 text-red-950 dark:bg-rose-950/60 dark:border-rose-500/40 dark:text-rose-100'
                    : feedback.kind === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950 dark:bg-emerald-950/60 dark:border-emerald-500/40 dark:text-emerald-100'
                      : 'bg-slate-50 border-slate-200 text-slate-900 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100'
                }`}
              >
                {feedback.kind === 'error' ? (
                  <AlertCircle
                    className="w-5 h-5 text-red-600 dark:text-rose-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : feedback.kind === 'success' ? (
                  <CheckCircle2
                    className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <Lightbulb
                    className="w-5 h-5 text-blue-600 dark:text-cyan-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <div className="text-sm">
                  <p className="font-semibold">
                    {feedback.kind === 'error'
                      ? `Algebra Check · ${feedback.title}`
                      : feedback.kind === 'success'
                        ? `Valid Step · ${feedback.title}`
                        : feedback.title}
                  </p>
                  <p className="mt-0.5 text-slate-700 dark:text-slate-300 leading-relaxed">
                    {feedback.message}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Step-by-Step Proof Ledger */}
          <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-6 transition-colors">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Algebraic Proof Ledger
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {history.length} {history.length === 1 ? 'step' : 'steps'} applied
              </span>
            </div>

            <div className="space-y-2.5 font-mono text-sm tabular-nums">
              <div className="flex items-center justify-between gap-4 py-2 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="font-semibold text-slate-900 dark:text-white">{originalEqStr}</span>
                <span className="text-xs font-sans font-medium text-slate-500 dark:text-slate-400 shrink-0">
                  Original Equation
                </span>
              </div>

              {history.length === 0 ? (
                <p className="text-xs font-sans text-slate-500 dark:text-slate-400 pt-2">
                  Select a simplification move or an inverse operation on the right to record your
                  first step.
                </p>
              ) : (
                history.map((step) => (
                  <div
                    key={step.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 dark:text-cyan-300 dark:bg-cyan-950/60 dark:border-cyan-500/40 px-2 py-0.5 rounded">
                        {step.bothSidesBadge || `Step ${step.id}`}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {step.resultingEquation}
                      </span>
                    </div>
                    <span className="text-xs font-sans text-slate-500 dark:text-slate-400">
                      {step.operationLabel}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Right Zone: Operation Workbench & Gemini Tutor Hint */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-6 transition-colors">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-1">
              Operation Workbench
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Choose how to transform the equation step-by-step.
            </p>

            {/* Simplify Controls */}
            <div className="mb-6">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
                1. Simplify Each Side (if needed)
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={solved}
                  onClick={() => executeOperation('distribute')}
                  className={`px-3.5 py-2.5 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    solved
                      ? 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-600 dark:border-slate-800 cursor-not-allowed'
                      : canDistribute
                        ? 'bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-500/50 dark:hover:bg-cyan-900/60'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800'
                  }`}
                >
                  Distribute
                </button>
                <button
                  type="button"
                  disabled={solved}
                  onClick={() => executeOperation('combine')}
                  className={`px-3.5 py-2.5 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    solved
                      ? 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-600 dark:border-slate-800 cursor-not-allowed'
                      : canCombine
                        ? 'bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-500/50 dark:hover:bg-cyan-900/60'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800'
                  }`}
                >
                  Combine Like Terms
                </button>
              </div>
            </div>

            {/* Inverse Operation Selector */}
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
                2. Apply Inverse Operation to Both Sides
              </p>

              <div className="grid grid-cols-4 gap-2 mb-4" role="group" aria-label="Choose inverse operation">
                {(['add', 'subtract', 'multiply', 'divide'] as const).map((opKey) => {
                  const cfg = OP_LABELS[opKey];
                  const active = selectedOp === opKey;
                  return (
                    <button
                      key={opKey}
                      type="button"
                      disabled={solved}
                      onClick={() => setSelectedOp(opKey)}
                      className={`py-2.5 px-2 rounded-lg border text-center transition-colors ${
                        solved
                          ? 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-600 dark:border-slate-800 cursor-not-allowed'
                          : active
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-cyan-400 dark:text-slate-950 dark:border-cyan-400'
                            : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="block font-mono text-base font-bold leading-none mb-1">
                        {cfg.symbol}
                      </span>
                      <span className="block text-[11px] font-medium">{cfg.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Term Quick-Pick Buttons */}
              <div className="mb-4">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                  Pick a term to apply ({OP_LABELS[selectedOp].symbol} term to both sides):
                </p>
                <div className="flex flex-wrap gap-2">
                  {suggestedTerms.map((term) => (
                    <button
                      key={term}
                      type="button"
                      disabled={solved}
                      onClick={() => handleApplyInverse(term)}
                      className={`px-3.5 py-2 font-mono text-sm font-semibold rounded-lg border transition-colors tabular-nums ${
                        solved
                          ? 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-600 dark:border-slate-800 cursor-not-allowed'
                          : 'bg-slate-50 text-slate-900 border-slate-300 hover:bg-blue-600 hover:text-white hover:border-blue-600 dark:bg-slate-900 dark:text-white dark:border-slate-700 dark:hover:bg-cyan-400 dark:hover:text-slate-950 dark:hover:border-cyan-400'
                      }`}
                    >
                      {OP_LABELS[selectedOp].symbol} {term}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Term Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleApplyInverse();
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-slate-500 dark:text-slate-400">
                    {OP_LABELS[selectedOp].symbol}
                  </span>
                  <input
                    type="text"
                    disabled={solved}
                    value={customTerm}
                    onChange={(e) => setCustomTerm(e.target.value)}
                    placeholder="Or type term (e.g. 2x, 7, -4)"
                    aria-label="Custom algebraic term"
                    className="w-full pl-8 pr-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 dark:focus:ring-cyan-400 focus:border-blue-600 dark:focus:border-cyan-400 disabled:bg-slate-100 dark:disabled:bg-slate-900/50"
                  />
                </div>
                <button
                  type="submit"
                  disabled={solved}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 dark:bg-cyan-400 dark:text-slate-950 dark:hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 disabled:bg-slate-300 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 disabled:cursor-not-allowed"
                >
                  Apply
                </button>
              </form>
            </div>
          </div>

          {/* Gemini AI Tutor Hint Card */}
          <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-6 transition-colors">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="w-4 h-4 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Next-Step Tutor Hint
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Won&apos;t break streak
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
              Stuck on what to undo next? Ask the Gemini tutor for the next logical algebraic move
              without revealing the final value of x.
            </p>

            <button
              type="button"
              disabled={solved || hintLoading}
              onClick={handleRequestHint}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-amber-950 bg-amber-100 border border-amber-300 rounded-lg hover:bg-amber-200 dark:bg-amber-300 dark:border-amber-300 dark:hover:bg-amber-200 transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {hintLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Analyzing equation...</span>
                </>
              ) : (
                <>
                  <Lightbulb className="w-4 h-4" aria-hidden="true" />
                  <span>Hint: What&apos;s Next?</span>
                </>
              )}
            </button>

            {hintText && (
              <div className="mt-4 bg-amber-50 dark:bg-slate-900 border border-amber-200 dark:border-amber-400/40 rounded-lg p-3.5 text-sm text-slate-800 dark:text-amber-100 leading-relaxed">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-300 mb-1">
                  Tutor Hint
                </p>
                <p>{hintText}</p>
              </div>
            )}

            {hintError && (
              <div className="mt-4 bg-red-50 dark:bg-rose-950/60 border border-red-200 dark:border-rose-500/40 rounded-lg p-3.5 text-xs text-red-900 dark:text-rose-200 leading-relaxed">
                {hintError}
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
};
