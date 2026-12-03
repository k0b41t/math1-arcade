import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Crosshair,
  Flame,
  Lightbulb,
  Loader2,
  Minus,
  Plus,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  createSignatureSlopeProblem,
  evaluateShot,
  formatLinearEquation,
  formatRational,
  generateSlopeProblem,
  parseInterceptInput,
  parseSlopeInput,
  reduceFraction,
  type Rational,
  type ShotEvaluation,
  type SlopeDifficulty,
  type SlopeProblem,
} from '../lib/slopeEngine';
import { playErrorSound, playSolvedSound, playStepSound } from '../lib/soundFx';

interface SlopeSniperProps {
  streak: number;
  bestStreak: number;
  totalSolved: number;
  isDark: boolean;
  onProblemSolved: (hadMiss: boolean) => void;
  onShotMissed: () => void;
}

const SVG_SIZE = 560;
const PAD = 38;
const PLOT_SIZE = SVG_SIZE - PAD * 2; // 484
const GRID_MIN = -10;
const GRID_MAX = 10;
const UNIT = PLOT_SIZE / (GRID_MAX - GRID_MIN); // 24.2

function toSvgX(x: number): number {
  return PAD + (x - GRID_MIN) * UNIT;
}

function toSvgY(y: number): number {
  return PAD + (GRID_MAX - y) * UNIT;
}

function clampLabelOffset(ptX: number, ptY: number): { dx: number; dy: number; anchor: 'start' | 'end' | 'middle' } {
  const dx = ptX >= 6 ? -10 : 10;
  const anchor: 'start' | 'end' | 'middle' = ptX >= 6 ? 'end' : 'start';
  const dy = ptY >= 8 ? 16 : -10;
  return { dx, dy, anchor };
}

export const SlopeSniper: React.FC<SlopeSniperProps> = ({
  streak,
  bestStreak,
  totalSolved,
  isDark,
  onProblemSolved,
  onShotMissed,
}) => {
  const [difficulty, setDifficulty] = useState<SlopeDifficulty>('warmup');
  const [problem, setProblem] = useState<SlopeProblem>(() => createSignatureSlopeProblem());

  // Warm-Up & Standard controls
  const [rise, setRise] = useState<number>(1);
  const [run, setRun] = useState<number>(1);
  const [bValue, setBValue] = useState<number>(0);

  // Challenge direct inputs
  const [challengeMInput, setChallengeMInput] = useState<string>('');
  const [challengeBInput, setChallengeBInput] = useState<string>('');

  // Shot & round state
  const [firedShot, setFiredShot] = useState<{ m: Rational; b: number; evalResult: ShotEvaluation } | null>(null);
  const [solved, setSolved] = useState(false);
  const [hadMissThisRound, setHadMissThisRound] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);

  // Hover coordinate readout on SVG
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);

  // Gemini Hint state
  const [hintText, setHintText] = useState<string | null>(null);
  const [hintError, setHintError] = useState<string | null>(null);
  const [hintLoading, setHintLoading] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);

  const currentControlM = useMemo(() => reduceFraction(rise, run), [rise, run]);

  const activePlayerLine = useMemo((): { m: Rational; b: number } | null => {
    if (difficulty === 'challenge') {
      const pm = parseSlopeInput(challengeMInput);
      const pb = parseInterceptInput(challengeBInput);
      if (pm.valid && pm.value && pb.valid && pb.value !== null) {
        return { m: pm.value, b: pb.value };
      }
      return null;
    }
    return { m: currentControlM, b: bValue };
  }, [difficulty, challengeMInput, challengeBInput, currentControlM, bValue]);

  const startNewRound = (targetDifficulty: SlopeDifficulty = difficulty) => {
    const prevEq = formatLinearEquation(problem.trueM, problem.trueB);
    const next = generateSlopeProblem(targetDifficulty, prevEq);
    setProblem(next);
    setRise(1);
    setRun(targetDifficulty === 'standard' ? 2 : 1);
    setBValue(0);
    setChallengeMInput('');
    setChallengeBInput('');
    setFiredShot(null);
    setSolved(false);
    setHadMissThisRound(false);
    setInputError(null);
    setHintText(null);
    setHintError(null);
  };

  const handleDifficultyChange = (nextDiff: SlopeDifficulty) => {
    setDifficulty(nextDiff);
    startNewRound(nextDiff);
  };

  const handleFireLaser = () => {
    if (solved) return;
    setInputError(null);

    let shotM: Rational;
    let shotB: number;

    if (difficulty === 'challenge') {
      const parsedM = parseSlopeInput(challengeMInput);
      const parsedB = parseInterceptInput(challengeBInput);
      if (!parsedM.valid || !parsedM.value) {
        setInputError('Enter a valid slope m (an integer like -2 or fraction like 3/4).');
        playErrorSound(soundEnabled);
        return;
      }
      if (!parsedB.valid || parsedB.value === null) {
        setInputError('Enter a valid integer y-intercept b between -20 and 20.');
        playErrorSound(soundEnabled);
        return;
      }
      shotM = parsedM.value;
      shotB = parsedB.value;
    } else {
      shotM = currentControlM;
      shotB = bValue;
    }

    const evalResult = evaluateShot(problem, shotM, shotB);
    setFiredShot({ m: shotM, b: shotB, evalResult });
    setHintText(null);
    setHintError(null);

    if (evalResult.hitAllTargets) {
      playSolvedSound(soundEnabled);
      setSolved(true);
      onProblemSolved(hadMissThisRound);
    } else {
      playErrorSound(soundEnabled);
      setHadMissThisRound(true);
      onShotMissed();
    }
  };

  const handleRequestHint = async () => {
    if (solved || hintLoading) return;
    setHintLoading(true);
    setHintError(null);

    const mForHint =
      difficulty === 'challenge'
        ? challengeMInput.trim() || 'not entered yet'
        : formatRational(currentControlM);
    const bForHint =
      difficulty === 'challenge' ? challengeBInput.trim() || 'not entered yet' : bValue;

    try {
      const response = await fetch('/api/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameType: 'Slope Sniper',
          difficulty,
          targetCoordinates: problem.targets,
          hazardCoordinates: problem.hazards,
          currentM: mForHint,
          currentB: bForHint,
          lastError: firedShot && !firedShot.evalResult.hitAllTargets ? firedShot.evalResult.feedbackMessage : null,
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

  // Compute SVG endpoints for a line y = m*x + b from x = -11 to x = 11 (clipped to grid box)
  const getLineSegment = (m: Rational, b: number) => {
    const slopeVal = m.num / m.den;
    const x1 = -11;
    const y1 = slopeVal * x1 + b;
    const x2 = 11;
    const y2 = slopeVal * x2 + b;
    return {
      x1: toSvgX(x1),
      y1: toSvgY(y1),
      x2: toSvgX(x2),
      y2: toSvgY(y2),
    };
  };

  const showPreviewLine = difficulty === 'warmup' && !firedShot && activePlayerLine !== null;
  const previewSeg = showPreviewLine && activePlayerLine ? getLineSegment(activePlayerLine.m, activePlayerLine.b) : null;
  const firedSeg = firedShot ? getLineSegment(firedShot.m, firedShot.b) : null;

  // Rise/run triangle on miss
  const missTriangle =
    firedShot && !firedShot.evalResult.hitAllTargets ? firedShot.evalResult.trianglePoints : null;

  const gridTicks = Array.from({ length: 21 }, (_, idx) => idx - 10);
  const labelTicks = [-10, -8, -6, -4, -2, 2, 4, 6, 8, 10];

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = SVG_SIZE / rect.width;
    const scaleY = SVG_SIZE / rect.height;
    const svgX = (e.clientX - rect.left) * scaleX;
    const svgY = (e.clientY - rect.top) * scaleY;
    const gx = Math.round((svgX - PAD) / UNIT + GRID_MIN);
    const gy = Math.round(GRID_MAX - (svgY - PAD) / UNIT);
    if (gx >= -10 && gx <= 10 && gy >= -10 && gy <= 10) {
      setHoverCoord({ x: gx, y: gy });
    } else {
      setHoverCoord(null);
    }
  };

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
      {/* Top Game Toolbar / Unobtrusive HUD */}
      <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 sm:px-6 py-4 mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 transition-colors">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Slope Sniper
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono text-slate-700 dark:text-cyan-300">
                {problem.standardCodes.join(' · ')}
              </span>{' '}
              · Linear Functions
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
                { id: 'challenge', label: 'Challenge' },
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
              onClick={() => startNewRound(difficulty)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 dark:text-slate-200 dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              New Target
            </button>
          </div>
        </div>
      </div>

      {/* Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Stage: Interactive SVG Coordinate Plane (-10 to 10) */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 transition-colors">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span
                  className="w-2.5 h-2.5 rounded-full bg-blue-600 dark:bg-cyan-400 inline-block"
                  aria-hidden="true"
                />
                Target Node
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rotate-45 bg-red-600 dark:bg-rose-500 inline-block" aria-hidden="true" />
                Hazard (Avoid)
              </span>
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {hoverCoord ? `Cursor: (${hoverCoord.x}, ${hoverCoord.y})` : 'Grid: [-10, 10] × [-10, 10]'}
            </span>
          </div>

          <div className="w-full max-w-[580px] mx-auto border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-[#070D1A] overflow-hidden">
            <svg
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Coordinate grid from -10 to 10 on both x and y axes"
              onMouseMove={handleSvgMouseMove}
              onMouseLeave={() => setHoverCoord(null)}
            >
              <defs>
                <clipPath id="slope-grid-clip">
                  <rect x={PAD} y={PAD} width={PLOT_SIZE} height={PLOT_SIZE} />
                </clipPath>
              </defs>

              {/* Plot Background */}
              <rect
                x={PAD}
                y={PAD}
                width={PLOT_SIZE}
                height={PLOT_SIZE}
                fill={isDark ? '#070D1A' : '#FFFFFF'}
              />

              {/* Gridlines (-10 to 10) */}
              {gridTicks.map((t) => {
                const isMajor = t % 5 === 0 && t !== 0;
                const isAxis = t === 0;
                const strokeColor = isDark
                  ? isAxis
                    ? '#38BDF8'
                    : isMajor
                      ? '#1E3A5F'
                      : '#111F38'
                  : isAxis
                    ? '#334155'
                    : isMajor
                      ? '#CBD5E1'
                      : '#EEF2F7';
                const strokeOpacity = isDark && isAxis ? 0.65 : 1;
                const strokeWidth = isAxis ? 1.75 : isMajor ? 1.1 : 1;
                const sx = toSvgX(t);
                const sy = toSvgY(t);
                return (
                  <g key={`grid-${t}`}>
                    <line
                      x1={sx}
                      y1={PAD}
                      x2={sx}
                      y2={PAD + PLOT_SIZE}
                      stroke={strokeColor}
                      strokeOpacity={strokeOpacity}
                      strokeWidth={strokeWidth}
                    />
                    <line
                      x1={PAD}
                      y1={sy}
                      x2={PAD + PLOT_SIZE}
                      y2={sy}
                      stroke={strokeColor}
                      strokeOpacity={strokeOpacity}
                      strokeWidth={strokeWidth}
                    />
                  </g>
                );
              })}

              {/* Axis Tick Labels */}
              {labelTicks.map((t) => (
                <g
                  key={`lbl-${t}`}
                  className="font-mono text-[10px]"
                  fill={isDark ? '#94A3B8' : '#64748B'}
                >
                  {/* X-axis numbers along y = 0 */}
                  <text x={toSvgX(t)} y={toSvgY(0) + 14} textAnchor="middle">
                    {t}
                  </text>
                  {/* Y-axis numbers along x = 0 */}
                  <text x={toSvgX(0) - 8} y={toSvgY(t) + 3.5} textAnchor="end">
                    {t}
                  </text>
                </g>
              ))}

              {/* Axis Name Labels */}
              <text
                x={PAD + PLOT_SIZE + 12}
                y={toSvgY(0) + 4}
                className="font-mono text-xs font-bold"
                fill={isDark ? '#38BDF8' : '#0F172A'}
              >
                x
              </text>
              <text
                x={toSvgX(0)}
                y={PAD - 12}
                textAnchor="middle"
                className="font-mono text-xs font-bold"
                fill={isDark ? '#38BDF8' : '#0F172A'}
              >
                y
              </text>

              {/* Clipped Line & Triangle Layer */}
              <g clipPath="url(#slope-grid-clip)">
                {/* Warm-Up Live Preview Line */}
                {previewSeg && (
                  <line
                    x1={previewSeg.x1}
                    y1={previewSeg.y1}
                    x2={previewSeg.x2}
                    y2={previewSeg.y2}
                    stroke={isDark ? '#22D3EE' : '#2563EB'}
                    strokeWidth={2.25}
                    strokeDasharray="6 5"
                    opacity={0.8}
                  />
                )}

                {/* Warm-Up Y-Intercept Marker */}
                {difficulty === 'warmup' && !firedShot && bValue >= -10 && bValue <= 10 && (
                  <circle
                    cx={toSvgX(0)}
                    cy={toSvgY(bValue)}
                    r={4.5}
                    fill={isDark ? '#070D1A' : '#FFFFFF'}
                    stroke={isDark ? '#22D3EE' : '#2563EB'}
                    strokeWidth={2}
                  />
                )}

                {/* Fired Laser Line */}
                {firedSeg && firedShot && (
                  <line
                    x1={firedSeg.x1}
                    y1={firedSeg.y1}
                    x2={firedSeg.x2}
                    y2={firedSeg.y2}
                    stroke={
                      firedShot.evalResult.hitAllTargets
                        ? isDark
                          ? '#34D399'
                          : '#059669'
                        : isDark
                          ? '#FB7185'
                          : '#DC2626'
                    }
                    strokeWidth={firedShot.evalResult.hitAllTargets ? 3.25 : 2.5}
                    strokeDasharray={firedShot.evalResult.hitAllTargets ? undefined : '7 4'}
                  />
                )}

                {/* Visual Rise / Run Triangle when player misses */}
                {missTriangle && (() => {
                  const [p1, p2] = missTriangle;
                  const runVal = p2.x - p1.x;
                  const riseVal = p2.y - p1.y;
                  const cornerX = toSvgX(p2.x);
                  const cornerY = toSvgY(p1.y);
                  const p1x = toSvgX(p1.x);
                  const p1y = toSvgY(p1.y);
                  const p2x = toSvgX(p2.x);
                  const p2y = toSvgY(p2.y);

                  return (
                    <g>
                      <polygon
                        points={`${p1x},${p1y} ${cornerX},${cornerY} ${p2x},${p2y}`}
                        fill="#F59E0B"
                        opacity={isDark ? 0.16 : 0.12}
                      />
                      <line
                        x1={p1x}
                        y1={p1y}
                        x2={cornerX}
                        y2={cornerY}
                        stroke={isDark ? '#38BDF8' : '#2563EB'}
                        strokeWidth={2}
                        strokeDasharray="4 3"
                      />
                      <line
                        x1={cornerX}
                        y1={cornerY}
                        x2={p2x}
                        y2={p2y}
                        stroke={isDark ? '#FBBF24' : '#D97706'}
                        strokeWidth={2}
                        strokeDasharray="4 3"
                      />
                      <rect
                        x={(p1x + cornerX) / 2 - 28}
                        y={p1y + (riseVal >= 0 ? 6 : -22)}
                        width={56}
                        height={16}
                        rx={4}
                        fill={isDark ? '#0C4A6E' : '#EFF6FF'}
                        stroke={isDark ? '#38BDF8' : '#93C5FD'}
                      />
                      <text
                        x={(p1x + cornerX) / 2}
                        y={p1y + (riseVal >= 0 ? 17 : -11)}
                        textAnchor="middle"
                        className="font-mono text-[10px] font-bold"
                        fill={isDark ? '#E0F2FE' : '#1D4ED8'}
                      >
                        run +{runVal}
                      </text>
                      <rect
                        x={cornerX + (p2.x >= 5 ? -66 : 6)}
                        y={(cornerY + p2y) / 2 - 8}
                        width={60}
                        height={16}
                        rx={4}
                        fill={isDark ? '#451A03' : '#FFFBEB'}
                        stroke={isDark ? '#FBBF24' : '#FCD34D'}
                      />
                      <text
                        x={cornerX + (p2.x >= 5 ? -36 : 36)}
                        y={(cornerY + p2y) / 2 + 3.5}
                        textAnchor="middle"
                        className="font-mono text-[10px] font-bold"
                        fill={isDark ? '#FEF3C7' : '#B45309'}
                      >
                        rise {riseVal >= 0 ? `+${riseVal}` : riseVal}
                      </text>
                    </g>
                  );
                })()}
              </g>

              {/* Outer Border around Grid */}
              <rect
                x={PAD}
                y={PAD}
                width={PLOT_SIZE}
                height={PLOT_SIZE}
                fill="none"
                stroke={isDark ? '#1E3A5F' : '#CBD5E1'}
                strokeWidth={1.25}
              />

              {/* Red Hazard Points */}
              {problem.hazards.map((h, idx) => {
                const hx = toSvgX(h.x);
                const hy = toSvgY(h.y);
                const isHit = firedShot?.evalResult.hitHazards.some(
                  (hit) => hit.x === h.x && hit.y === h.y
                );
                return (
                  <g key={`hazard-${idx}`}>
                    {isHit && (
                      <circle
                        cx={hx}
                        cy={hy}
                        r={13}
                        fill={isDark ? '#4C0519' : '#FEE2E2'}
                        stroke="#F43F5E"
                        strokeWidth={1.5}
                      />
                    )}
                    <polygon
                      points={`${hx},${hy - 7} ${hx + 7},${hy} ${hx},${hy + 7} ${hx - 7},${hy}`}
                      fill={isDark ? '#F43F5E' : '#DC2626'}
                      stroke={isDark ? '#FFE4E6' : '#FFFFFF'}
                      strokeWidth={1.5}
                    />
                    <text
                      x={hx}
                      y={hy - 11}
                      textAnchor="middle"
                      className="font-mono text-[10px] font-semibold"
                      fill={isDark ? '#FDA4AF' : '#B91C1C'}
                    >
                      ({h.x}, {h.y})
                    </text>
                  </g>
                );
              })}

              {/* Target Nodes */}
              {problem.targets.map((t, idx) => {
                const tx = toSvgX(t.x);
                const ty = toSvgY(t.y);
                const { dx, dy, anchor } = clampLabelOffset(t.x, t.y);
                const isTargetHit = solved;
                const fillCol = isTargetHit
                  ? isDark
                    ? '#34D399'
                    : '#059669'
                  : isDark
                    ? '#22D3EE'
                    : '#2563EB';
                const ringCol = isTargetHit
                  ? isDark
                    ? '#065F46'
                    : '#A7F3D0'
                  : isDark
                    ? '#083344'
                    : '#BFDBFE';

                return (
                  <g key={`target-${idx}`}>
                    <circle cx={tx} cy={ty} r={10} fill={ringCol} opacity={0.75} />
                    <circle
                      cx={tx}
                      cy={ty}
                      r={5.5}
                      fill={fillCol}
                      stroke={isDark ? '#ECFEFF' : '#FFFFFF'}
                      strokeWidth={1.75}
                    />
                    <text
                      x={tx + dx}
                      y={ty + dy}
                      textAnchor={anchor}
                      className="font-mono text-[11px] font-bold"
                      fill={
                        isTargetHit
                          ? isDark
                            ? '#6EE7B7'
                            : '#065F46'
                          : isDark
                            ? '#F1F5F9'
                            : '#0F172A'
                      }
                    >
                      {t.label ? `${t.label} ` : ''}({t.x}, {t.y})
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Right Control & Hint Deck */}
        <aside className="lg:col-span-5 space-y-5">
          {/* Coordinates & Aim Controls */}
          <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-6 transition-colors">
            <div className="flex items-center justify-between gap-4 mb-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Laser Calibration
              </h2>
              <span className="text-xs font-medium text-slate-500 dark:text-cyan-300">
                {difficulty === 'warmup'
                  ? 'Live preview on'
                  : difficulty === 'standard'
                    ? 'Preview hidden'
                    : 'Direct entry'}
              </span>
            </div>

            {/* Target Coordinates Summary */}
            <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 mb-5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {difficulty === 'challenge'
                  ? 'Given Coordinates (Solve m and b)'
                  : 'Target Coordinates to Hit'}
              </p>
              <div className="flex flex-wrap items-center gap-3 font-mono text-sm font-semibold text-slate-900 dark:text-cyan-300 tabular-nums">
                {problem.targets.map((t) => (
                  <span key={`${t.x}-${t.y}`}>
                    {t.label ? `${t.label}: ` : ''}({t.x}, {t.y})
                  </span>
                ))}
              </div>
            </div>

            {difficulty !== 'challenge' ? (
              <div className="space-y-5">
                {/* Current Equation Readout */}
                <div className="bg-slate-900 dark:bg-[#070D1A] border border-slate-800 text-white rounded-lg px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-400">Aimed Line</span>
                  <span className="font-mono text-lg font-bold tabular-nums">
                    {formatLinearEquation(currentControlM, bValue)}
                  </span>
                </div>

                {/* Slope (m) Rise / Run Steppers */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Slope (m = Rise / Run)
                    </span>
                    <span className="font-mono text-sm font-bold text-blue-700 dark:text-cyan-300 tabular-nums">
                      m = {formatRational(currentControlM)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {/* Rise Stepper */}
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-white dark:bg-slate-900">
                      <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                        Rise (Δy)
                      </span>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={solved || rise <= -9}
                          onClick={() => {
                            setRise((r) => Math.max(-9, r - 1));
                            setFiredShot(null);
                            playStepSound(soundEnabled);
                          }}
                          aria-label="Decrease rise"
                          className="p-2 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 disabled:opacity-40"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                          {rise > 0 ? `+${rise}` : rise}
                        </span>
                        <button
                          type="button"
                          disabled={solved || rise >= 9}
                          onClick={() => {
                            setRise((r) => Math.min(9, r + 1));
                            setFiredShot(null);
                            playStepSound(soundEnabled);
                          }}
                          aria-label="Increase rise"
                          className="p-2 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 disabled:opacity-40"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Run Stepper */}
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-white dark:bg-slate-900">
                      <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                        Run (Δx)
                      </span>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={solved || run <= 1}
                          onClick={() => {
                            setRun((r) => Math.max(1, r - 1));
                            setFiredShot(null);
                            playStepSound(soundEnabled);
                          }}
                          aria-label="Decrease run"
                          className="p-2 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 disabled:opacity-40"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                          +{run}
                        </span>
                        <button
                          type="button"
                          disabled={solved || run >= 9}
                          onClick={() => {
                            setRun((r) => Math.min(9, r + 1));
                            setFiredShot(null);
                            playStepSound(soundEnabled);
                          }}
                          aria-label="Increase run"
                          className="p-2 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 disabled:opacity-40"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Y-Intercept (b) Control */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <label
                      htmlFor="b-slider"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Y-Intercept (b):{' '}
                      <span className="font-mono text-slate-900 dark:text-white">{bValue}</span>
                    </label>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      (0, {bValue})
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={solved || bValue <= -10}
                      onClick={() => {
                        setBValue((b) => Math.max(-10, b - 1));
                        setFiredShot(null);
                        playStepSound(soundEnabled);
                      }}
                      aria-label="Decrease y-intercept b"
                      className="p-2 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800 disabled:opacity-40"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      id="b-slider"
                      type="range"
                      min={-10}
                      max={10}
                      step={1}
                      disabled={solved}
                      value={bValue}
                      onChange={(e) => {
                        setBValue(Number(e.target.value));
                        setFiredShot(null);
                      }}
                      className="flex-1 accent-blue-600 dark:accent-cyan-400 cursor-pointer"
                    />
                    <button
                      type="button"
                      disabled={solved || bValue >= 10}
                      onClick={() => {
                        setBValue((b) => Math.min(10, b + 1));
                        setFiredShot(null);
                        playStepSound(soundEnabled);
                      }}
                      aria-label="Increase y-intercept b"
                      className="p-2 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800 disabled:opacity-40"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Challenge Mode: Direct Entry for m and b */
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleFireLaser();
                }}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="challenge-slope"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Slope (m) — integer or reduced fraction
                  </label>
                  <input
                    id="challenge-slope"
                    type="text"
                    disabled={solved}
                    value={challengeMInput}
                    onChange={(e) => {
                      setChallengeMInput(e.target.value);
                      setFiredShot(null);
                      setInputError(null);
                    }}
                    placeholder="e.g. 2/3 or -3"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 dark:focus:ring-cyan-400 disabled:bg-slate-100 dark:disabled:bg-slate-900/50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="challenge-intercept"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Y-Intercept (b) — integer
                  </label>
                  <input
                    id="challenge-intercept"
                    type="text"
                    disabled={solved}
                    value={challengeBInput}
                    onChange={(e) => {
                      setChallengeBInput(e.target.value);
                      setFiredShot(null);
                      setInputError(null);
                    }}
                    placeholder="e.g. -4 or 5"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 dark:focus:ring-cyan-400 disabled:bg-slate-100 dark:disabled:bg-slate-900/50"
                  />
                </div>
              </form>
            )}

            {/* Primary Fire / Next Target CTA */}
            <div className="mt-6">
              {!solved ? (
                <button
                  type="button"
                  onClick={handleFireLaser}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 dark:bg-cyan-400 dark:text-slate-950 dark:hover:bg-cyan-300 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
                >
                  <Crosshair className="w-4 h-4" aria-hidden="true" />
                  <span>Fire Laser</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startNewRound(difficulty)}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 dark:bg-emerald-400 dark:text-slate-950 dark:hover:bg-emerald-300 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:focus-visible:ring-emerald-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
                >
                  <span>Next Target</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Input Validation Error */}
            {inputError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 dark:border-rose-500/40 dark:bg-rose-950/60 p-3.5 flex items-start gap-2.5 text-sm text-red-900 dark:text-rose-100"
              >
                <AlertCircle
                  className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{inputError}</span>
              </div>
            )}

            {/* Shot Feedback Banner */}
            {firedShot && (
              <div
                role="status"
                aria-live="polite"
                className={`mt-4 rounded-lg border p-4 flex items-start gap-3 ${
                  firedShot.evalResult.hitAllTargets
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950 dark:bg-emerald-950/60 dark:border-emerald-500/50 dark:text-emerald-100'
                    : 'bg-red-50 border-red-200 text-red-950 dark:bg-rose-950/60 dark:border-rose-500/50 dark:text-rose-100'
                }`}
              >
                {firedShot.evalResult.hitAllTargets ? (
                  <CheckCircle2
                    className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="w-5 h-5 text-red-600 dark:text-rose-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <div className="text-sm">
                  <p className="font-semibold">
                    {firedShot.evalResult.hitAllTargets ? 'DIRECT HIT · ' : 'SHOT MISSED · '}
                    {firedShot.evalResult.feedbackTitle}
                  </p>
                  <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                    {firedShot.evalResult.feedbackMessage}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Gemini Tutor Hint Card */}
          <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-6 transition-colors">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="w-4 h-4 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Slope &amp; Intercept Hint
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Won&apos;t break streak
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
              Need help computing rise over run or solving for the y-intercept b? Ask the Gemini
              tutor for a next-step nudge.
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
                  <span>Analyzing coordinates...</span>
                </>
              ) : (
                <>
                  <Lightbulb className="w-4 h-4" aria-hidden="true" />
                  <span>Hint: Find Slope or Intercept</span>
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
