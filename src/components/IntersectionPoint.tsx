import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Crosshair,
  Flame,
  GitCompareArrows,
  Heart,
  Lightbulb,
  Loader2,
  Minus,
  Plus,
  Radio,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  applyEliminationMultiplier,
  createSignatureSystemsProblem,
  formatSubstitutionStep,
  generateSystemsProblem,
  getLinePerimeterEndpoints,
  type EliminationOutcome,
  type SystemsDifficulty,
  type SystemsProblem,
  type SystemSolutionType,
} from '../lib/systemsEngine';
import {
  playExplosionFx,
  playLaserPew,
  playLockOnChime,
  playShieldAlarmFx,
  playStepSound,
} from '../lib/soundFx';

interface IntersectionPointProps {
  streak: number;
  bestStreak: number;
  totalSolved: number;
  onProblemSolved: (hadError: boolean) => void;
  onSystemMissed: () => void;
}

type TacticalMode = 'cadet' | 'tactical' | 'commander';

const MODE_TO_ENGINE: Record<TacticalMode, SystemsDifficulty> = {
  cadet: 'warmup',
  tactical: 'standard',
  commander: 'challenge',
};

const HIGH_SCORE_KEY = 'math1_arcade_orbital_highscore';
const TARGETS_PER_WAVE = 5;
const COMMANDER_BONUS_SECONDS = 45;

const SVG_SIZE = 540;
const PAD = 38;
const PLOT_SIZE = SVG_SIZE - PAD * 2;
const GRID_MIN = -10;
const GRID_MAX = 10;
const UNIT = PLOT_SIZE / (GRID_MAX - GRID_MIN);

function toSvgX(x: number): number {
  return PAD + (x - GRID_MIN) * UNIT;
}

function toSvgY(y: number): number {
  return PAD + (GRID_MAX - y) * UNIT;
}

const EXPLOSION_SPARKS = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const dist = 28 + (i % 3) * 14;
  return {
    id: i,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist)}px`,
    color: i % 2 === 0 ? '#34D399' : '#38BDF8',
  };
});

export const IntersectionPoint: React.FC<IntersectionPointProps> = ({
  streak,
  bestStreak,
  totalSolved,
  onProblemSolved,
  onSystemMissed,
}) => {
  const [mode, setMode] = useState<TacticalMode>('cadet');
  const [problem, setProblem] = useState<SystemsProblem>(() => createSignatureSystemsProblem());

  // Arcade stakes & progression
  const [shields, setShields] = useState<number>(3);
  const [wave, setWave] = useState<number>(1);
  const [targetInWave, setTargetInWave] = useState<number>(1);
  const [combo, setCombo] = useState<number>(1);
  const [score, setScore] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(HIGH_SCORE_KEY);
      const parsed = saved ? Number(saved) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  });
  const [bonusSeconds, setBonusSeconds] = useState<number>(COMMANDER_BONUS_SECONDS);
  const [lastPointsAwarded, setLastPointsAwarded] = useState<number>(0);

  // Cadet mode Cannon 2 calibration
  const [cannon2M, setCannon2M] = useState<number>(-1);
  const [cannon2B, setCannon2B] = useState<number>(2);

  // Tactical / Commander step-helper state
  const [algebraMethod, setAlgebraMethod] = useState<'substitution' | 'elimination'>('substitution');
  const [subStepLevel, setSubStepLevel] = useState<0 | 1 | 2>(0);
  const [elimTargetEq, setElimTargetEq] = useState<1 | 2>(1);
  const [elimMultiplier, setElimMultiplier] = useState<number>(-2);
  const [elimOutcome, setElimOutcome] = useState<EliminationOutcome | null>(null);

  // Coordinate entry
  const [inputX, setInputX] = useState<string>('');
  const [inputY, setInputY] = useState<string>('');

  // Combat feedback & FX state
  const [roundCleared, setRoundCleared] = useState<boolean>(false);
  const [hadMissThisRound, setHadMissThisRound] = useState<boolean>(false);
  const [waveClearedBanner, setWaveClearedBanner] = useState<boolean>(false);
  const [beamFireKey, setBeamFireKey] = useState<number>(0);
  const [beamsFired, setBeamsFired] = useState<boolean>(false);
  const [shieldFlash, setShieldFlash] = useState<boolean>(false);
  const [explosion, setExplosion] = useState<{ x: number; y: number; key: number } | null>(null);

  const [combatLog, setCombatLog] = useState<{
    status: 'hit' | 'miss' | 'info';
    title: string;
    message: string;
    guessedCoord?: { x: number; y: number } | null;
  } | null>(null);

  // Gemini AI Co-Pilot Hint state
  const [hintText, setHintText] = useState<string | null>(null);
  const [hintError, setHintError] = useState<string | null>(null);
  const [hintLoading, setHintLoading] = useState<boolean>(false);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const isGameOver = shields <= 0;

  // Commander mode bonus timer
  useEffect(() => {
    if (mode !== 'commander' || roundCleared || isGameOver) return;
    const timer = window.setInterval(() => {
      setBonusSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, roundCleared, isGameOver]);

  const updateHighScore = (nextScore: number) => {
    if (nextScore > highScore) {
      setHighScore(nextScore);
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(nextScore));
      } catch {
        // ignore storage restrictions
      }
    }
  };

  const loadNextTarget = (targetMode: TacticalMode, advanceWaveProgress: boolean) => {
    const prevKey = `${problem.eq1Display}|${problem.eq2Display}`;
    const nextProblem = generateSystemsProblem(MODE_TO_ENGINE[targetMode], prevKey);
    setProblem(nextProblem);

    // Ensure Cadet Cannon 2 starts off-target so player calibrates it
    if (targetMode === 'cadet' && nextProblem.solution) {
      const startM = nextProblem.eq1.m.num === 1 ? -1 : 1;
      const startB = startM * nextProblem.solution.x + 2 === nextProblem.solution.y ? -3 : 2;
      setCannon2M(startM);
      setCannon2B(startB);
    } else {
      setCannon2M(-1);
      setCannon2B(2);
    }

    setAlgebraMethod(targetMode === 'commander' ? 'elimination' : 'substitution');
    setSubStepLevel(0);
    setElimTargetEq(1);
    setElimMultiplier(-2);
    setElimOutcome(null);
    setInputX('');
    setInputY('');
    setRoundCleared(false);
    setHadMissThisRound(false);
    setWaveClearedBanner(false);
    setBeamsFired(false);
    setExplosion(null);
    setCombatLog(null);
    setHintText(null);
    setHintError(null);
    setBonusSeconds(COMMANDER_BONUS_SECONDS);
    setLastPointsAwarded(0);

    if (advanceWaveProgress) {
      if (targetInWave >= TARGETS_PER_WAVE) {
        setWave((w) => w + 1);
        setTargetInWave(1);
      } else {
        setTargetInWave((t) => t + 1);
      }
    }
  };

  const restartMission = (targetMode: TacticalMode = mode) => {
    setShields(3);
    setWave(1);
    setTargetInWave(1);
    setCombo(1);
    setScore(0);
    loadNextTarget(targetMode, false);
  };

  const handleModeSwitch = (nextMode: TacticalMode) => {
    setMode(nextMode);
    restartMission(nextMode);
  };

  const triggerShieldImpact = (
    title: string,
    message: string,
    guessedCoord?: { x: number; y: number } | null
  ) => {
    playShieldAlarmFx(soundEnabled);
    setShieldFlash(true);
    window.setTimeout(() => setShieldFlash(false), 380);
    setShields((prev) => Math.max(0, prev - 1));
    setCombo(1);
    setHadMissThisRound(true);
    onSystemMissed();
    setCombatLog({
      status: 'miss',
      title,
      message,
      guessedCoord,
    });
  };

  const triggerTargetDestroyed = (
    hitPoint: { x: number; y: number },
    title: string,
    message: string
  ) => {
    playLockOnChime(soundEnabled);
    window.setTimeout(() => playExplosionFx(soundEnabled), 110);

    setExplosion({ x: hitPoint.x, y: hitPoint.y, key: Date.now() });
    setRoundCleared(true);
    onProblemSolved(hadMissThisRound);

    const activeCombo = hadMissThisRound ? 1 : combo;
    const basePts = mode === 'cadet' ? 100 : mode === 'tactical' ? 150 : 200;
    const timeBonus = mode === 'commander' ? bonusSeconds * 3 : 0;
    const awarded = (basePts + timeBonus) * activeCombo;
    const nextScore = score + awarded;
    setLastPointsAwarded(awarded);
    setScore(nextScore);
    updateHighScore(nextScore);

    if (!hadMissThisRound) {
      setCombo((c) => Math.min(5, c + 1));
    }

    if (targetInWave === TARGETS_PER_WAVE) {
      setWaveClearedBanner(true);
      setShields((s) => Math.min(3, s + 1));
    }

    setCombatLog({
      status: 'hit',
      title,
      message,
    });
  };

  const handleCadetFire = () => {
    if (roundCleared || isGameOver) return;
    playLaserPew(soundEnabled);
    setBeamsFired(true);
    setBeamFireKey((k) => k + 1);

    const sol = problem.solution!;
    const parallelToBeam1 = cannon2M === problem.eq1.m.num;
    const hitsDrone = !parallelToBeam1 && cannon2M * sol.x + cannon2B === sol.y;

    if (hitsDrone) {
      triggerTargetDestroyed(
        sol,
        `TARGET DESTROYED AT (${sol.x}, ${sol.y})`,
        `Crossfire locked! Cannon 1 (${problem.eq1Display}) and Cannon 2 (y = ${cannon2M}x ${cannon2B >= 0 ? `+ ${cannon2B}` : `- ${Math.abs(cannon2B)}`}) triangulated the drone at (${sol.x}, ${sol.y}).`
      );
    } else if (parallelToBeam1) {
      triggerShieldImpact(
        'PARALLEL BEAM MISFIRE',
        `Cannon 2 slope (m = ${cannon2M}) matches Cannon 1, so the beams never cross. Change slope m₂ so your beam intersects Cannon 1 on the drone.`
      );
    } else {
      const beamYAtDroneX = cannon2M * sol.x + cannon2B;
      triggerShieldImpact(
        'CROSSFIRE MISSED DRONE',
        `At x = ${sol.x}, Cannon 2 passed through y = ${beamYAtDroneX} instead of the drone's height. Recalibrate m₂ or b₂ and fire again.`
      );
    }
  };

  const handleAlgebraicFire = (chosenType: SystemSolutionType) => {
    if (roundCleared || isGameOver) return;

    if (chosenType === 'unique') {
      const trimmedX = inputX.trim();
      const trimmedY = inputY.trim();
      const xNum = Number(trimmedX);
      const yNum = Number(trimmedY);

      if (!trimmedX || !trimmedY || !Number.isInteger(xNum) || !Number.isInteger(yNum)) {
        playShieldAlarmFx(soundEnabled);
        setCombatLog({
          status: 'info',
          title: 'INVALID TARGETING COORDINATES',
          message: 'Enter integer coordinates for both x and y before firing crossfire.',
        });
        return;
      }

      playLaserPew(soundEnabled);
      setBeamsFired(true);
      setBeamFireKey((k) => k + 1);

      if (problem.solutionType === 'unique' && problem.solution) {
        if (xNum === problem.solution.x && yNum === problem.solution.y) {
          triggerTargetDestroyed(
            problem.solution,
            `DIRECT HIT AT (${xNum}, ${yNum})`,
            `Coordinates (${xNum}, ${yNum}) satisfy both ${problem.eq1Display} and ${problem.eq2Display}. Enemy drone neutralized!`
          );
        } else {
          const val1 = problem.eq1.A * xNum + problem.eq1.B * yNum;
          const val2 = problem.eq2.A * xNum + problem.eq2.B * yNum;
          triggerShieldImpact(
            'BEAMS MISSED TARGET',
            `Fired at (${xNum}, ${yNum}): Eq. 1 evaluated to ${val1} (needs ${problem.eq1.C}), Eq. 2 evaluated to ${val2} (needs ${problem.eq2.C}). Check the beam telemetry on radar.`,
            { x: xNum, y: yNum }
          );
        }
        return;
      }

      triggerShieldImpact(
        'ANOMALY DETECTED — USE JAM OR SYNC',
        problem.solutionType === 'none'
          ? 'Radar reveals parallel beams that never intersect! Hit JAM PARALLEL (No Solution).'
          : 'Radar reveals overlapping identical beams! Hit SYNC OVERLAP (Infinite Solutions).',
        { x: xNum, y: yNum }
      );
      return;
    }

    // Commander special cases: 'none' (Jam Parallel) or 'infinite' (Sync Overlap)
    playLaserPew(soundEnabled);
    setBeamsFired(true);
    setBeamFireKey((k) => k + 1);

    if (chosenType === problem.solutionType) {
      triggerTargetDestroyed(
        { x: 0, y: 0 },
        chosenType === 'none'
          ? 'PARALLEL THREAT JAMMED (NO SOLUTION)'
          : 'OVERLAP FREQUENCY SYNCED (INFINITE SOLUTIONS)',
        chosenType === 'none'
          ? 'Confirmed! Both equations share the same slope with distinct intercepts—the beams run parallel and never cross.'
          : 'Confirmed! One equation is a scalar multiple of the other—the beams overlap across every coordinate on the line.'
      );
    } else {
      triggerShieldImpact(
        'INCORRECT ANOMALY CLASSIFICATION',
        problem.solutionType === 'unique'
          ? 'These beams have different slopes and cross at a single coordinate (x, y). Solve and fire at (x, y).'
          : problem.solutionType === 'none'
            ? 'Variables cancel to a contradiction (0 = non-zero): use JAM PARALLEL (No Solution).'
            : 'Equations are scalar multiples (0 = 0): use SYNC OVERLAP (Infinite Solutions).'
      );
    }
  };

  const substitutionSteps = useMemo(() => {
    if (mode !== 'tactical') return null;
    return formatSubstitutionStep(problem.eq1, problem.eq2);
  }, [mode, problem]);

  const handleRunElimination = () => {
    if (roundCleared || isGameOver) return;
    const outcome = applyEliminationMultiplier(elimTargetEq, elimMultiplier, problem.eq1, problem.eq2);
    setElimOutcome(outcome);
    if (outcome.validElimination) {
      playLockOnChime(soundEnabled);
    } else {
      playStepSound(soundEnabled);
    }
  };

  const buildCurrentWorkTelemetry = (): string => {
    if (mode === 'cadet') {
      return `Cannon 1 locked: ${problem.eq1Display}; Player Cannon 2 calibrated to y = ${cannon2M}x ${cannon2B >= 0 ? `+ ${cannon2B}` : `- ${Math.abs(cannon2B)}`}`;
    }
    const parts: string[] = [];
    if (mode === 'tactical' && algebraMethod === 'substitution') {
      parts.push(`Substitution helper step ${subStepLevel}/2`);
    } else if (elimOutcome) {
      parts.push(
        `Elimination test: Eq.${elimTargetEq} × ${elimMultiplier} -> sum ${elimOutcome.sumEqLabel}`
      );
    }
    if (inputX || inputY) {
      parts.push(`Locked input (${inputX || '?'}, ${inputY || '?'})`);
    }
    return parts.join('; ') || 'Targeting computer awaiting input';
  };

  const handleRequestHint = async () => {
    if (roundCleared || isGameOver || hintLoading) return;
    setHintLoading(true);
    setHintError(null);

    try {
      const response = await fetch('/api/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          game: 'Intersection Point',
          difficulty: mode,
          equation1: problem.eq1Display,
          equation2: problem.eq2Display,
          currentWork: buildCurrentWorkTelemetry(),
          lastError: combatLog?.status === 'miss' ? combatLog.message : null,
        }),
      });

      const data = (await response.json()) as { hint?: string; error?: string };
      if (!response.ok || !data.hint) {
        setHintError(data.error || 'Co-pilot transmission failed. Retry in a moment.');
        return;
      }
      setHintText(data.hint);
    } catch {
      setHintError('Comms link offline while contacting AI co-pilot.');
    } finally {
      setHintLoading(false);
    }
  };

  // Perimeter endpoints & Cannon coordinates
  const beam1Pts = useMemo(
    () => getLinePerimeterEndpoints(problem.eq1.A, problem.eq1.B, problem.eq1.C),
    [problem]
  );

  const beam2Pts = useMemo(() => {
    if (mode === 'cadet') {
      return getLinePerimeterEndpoints(-cannon2M, 1, cannon2B);
    }
    return getLinePerimeterEndpoints(problem.eq2.A, problem.eq2.B, problem.eq2.C);
  }, [mode, cannon2M, cannon2B, problem]);

  const showBeam1 = mode === 'cadet' || beamsFired;
  const showBeam2 = mode === 'cadet' || beamsFired;
  const showDrone = (mode === 'cadet' || beamsFired) && problem.solution !== null;

  const gridTicks = Array.from({ length: 21 }, (_, idx) => idx - 10);
  const labelTicks = [-10, -8, -6, -4, -2, 2, 4, 6, 8, 10];

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Top Tactical HUD (Light & Dark Theme Aware) */}
      <div className="bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl px-4 sm:px-6 py-4 mb-6 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 transition-colors">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-blue-600 dark:text-cyan-400" aria-hidden="true" />
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Orbital Defense
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Systems of Equations ·{' '}
              <span className="font-mono text-blue-700 dark:text-cyan-300">CA CCSS A-REI.C.6</span>
            </p>
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800"
            role="group"
            aria-label="Tactical mode"
          >
            {(
              [
                { id: 'cadet', label: 'Cadet' },
                { id: 'tactical', label: 'Tactical' },
                { id: 'commander', label: 'Commander' },
              ] as const
            ).map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => handleModeSwitch(tier.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  mode === tier.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-cyan-400 dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800'
                }`}
              >
                {tier.label}
              </button>
            ))}
          </div>
        </div>

        {/* Arcade Stakes HUD: Shields, Wave, Combo, Score, High Score */}
        <div className="flex flex-wrap items-center gap-4 sm:gap-5 text-xs sm:text-sm tabular-nums">
          {/* 3 Shield Hearts */}
          <div className="flex items-center gap-1.5" aria-label={`Shields: ${shields} of 3`}>
            <span className="text-slate-500 dark:text-slate-400 font-medium mr-0.5">Shields</span>
            {[1, 2, 3].map((idx) => (
              <Heart
                key={idx}
                className={`w-4 h-4 transition-transform ${
                  idx <= shields
                    ? 'text-rose-500 fill-rose-500'
                    : 'text-slate-300 fill-slate-200 dark:text-slate-700 dark:fill-slate-800'
                }`}
                aria-hidden="true"
              />
            ))}
          </div>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400">Wave</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white">{wave}</span>
            <span className="font-mono text-xs text-blue-700 dark:text-cyan-300">
              ({targetInWave}/{TARGETS_PER_WAVE})
            </span>
          </div>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>

          <div className="flex items-center gap-1.5">
            <Flame
              className={`w-4 h-4 ${
                combo > 1
                  ? 'text-amber-500 dark:text-amber-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
              aria-hidden="true"
            />
            <span className="text-slate-500 dark:text-slate-400">Combo</span>
            <span className="font-mono font-bold text-amber-600 dark:text-amber-300">x{combo}</span>
          </div>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400">Score</span>
            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
              {score}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <Trophy className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" aria-hidden="true" />
            <span>Best</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white">
              {highScore}
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto sm:ml-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={soundEnabled ? 'Mute arcade sound effects' : 'Enable arcade sound effects'}
              className="p-2 text-slate-600 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => restartMission(mode)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 dark:text-slate-200 dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Mission</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Arena Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Stage: Tactical Radar Card */}
        <section className="lg:col-span-7">
          <div
            className={`relative bg-white dark:bg-slate-950 rounded-xl p-4 sm:p-5 border-2 transition-colors ${
              shieldFlash
                ? 'border-rose-500 shadow-[0_0_28px_rgba(244,63,94,0.45)]'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            {/* Radar Header Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-xs">
              <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-3 h-0.5 bg-cyan-500 dark:bg-cyan-400 inline-block" aria-hidden="true" />
                  Cannon 1
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-3 h-0.5 bg-amber-500 dark:bg-amber-400 inline-block" aria-hidden="true" />
                  Cannon 2
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" aria-hidden="true" />
                  {mode === 'cadet' || beamsFired ? 'Enemy Drone' : 'Drone Cloaked'}
                </span>
              </div>

              {mode === 'commander' ? (
                <div className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums">
                  <Clock
                    className={`w-3.5 h-3.5 ${
                      bonusSeconds > 10
                        ? 'text-blue-600 dark:text-cyan-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-slate-500 dark:text-slate-400">Time Bonus:</span>
                  <span
                    className={
                      bonusSeconds > 10
                        ? 'text-blue-700 dark:text-cyan-300 font-bold'
                        : 'text-amber-600 dark:text-amber-300 font-bold'
                    }
                  >
                    +{bonusSeconds * 3}
                  </span>
                </div>
              ) : (
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  Streak: {streak} · Best: {bestStreak} · Cleared: {totalSolved}
                </span>
              )}
            </div>

            {/* Tactical Radar Screen */}
            <div className="relative w-full max-w-[560px] mx-auto rounded-lg overflow-hidden border border-slate-300 dark:border-slate-800 bg-[#070D1A]">
              <svg
                viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                className="w-full h-auto block select-none"
                role="img"
                aria-label="Orbital Defense tactical radar coordinate grid from -10 to 10"
              >
                <defs>
                  <clipPath id="orbital-radar-clip">
                    <rect x={PAD} y={PAD} width={PLOT_SIZE} height={PLOT_SIZE} />
                  </clipPath>
                  <filter id="beam-glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="2.4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Deep Space Radar Canvas */}
                <rect x={PAD} y={PAD} width={PLOT_SIZE} height={PLOT_SIZE} fill="#070D1A" />

                {/* Subtle Radar Concentric Range Rings */}
                <g clipPath="url(#orbital-radar-clip)" opacity={0.22}>
                  {[3, 6, 9].map((r) => (
                    <circle
                      key={`ring-${r}`}
                      cx={toSvgX(0)}
                      cy={toSvgY(0)}
                      r={r * UNIT}
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth={1}
                      strokeDasharray="3 4"
                    />
                  ))}
                </g>

                {/* Coordinate Gridlines (-10 to 10) */}
                {gridTicks.map((t) => {
                  const isMajor = t % 5 === 0 && t !== 0;
                  const isAxis = t === 0;
                  const strokeColor = isAxis ? '#38BDF8' : isMajor ? '#1E3A5F' : '#111F38';
                  const strokeOpacity = isAxis ? 0.65 : 1;
                  const strokeWidth = isAxis ? 1.5 : isMajor ? 1 : 0.85;
                  const sx = toSvgX(t);
                  const sy = toSvgY(t);
                  return (
                    <g key={`radar-grid-${t}`}>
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

                {/* Axis Tick Numbers */}
                {labelTicks.map((t) => (
                  <g key={`radar-lbl-${t}`} className="font-mono text-[10px]" fill="#94A3B8">
                    <text x={toSvgX(t)} y={toSvgY(0) + 14} textAnchor="middle">
                      {t}
                    </text>
                    <text x={toSvgX(0) - 8} y={toSvgY(t) + 3.5} textAnchor="end">
                      {t}
                    </text>
                  </g>
                ))}

                {/* Axis Names */}
                <text
                  x={PAD + PLOT_SIZE + 12}
                  y={toSvgY(0) + 4}
                  className="font-mono text-xs font-bold"
                  fill="#38BDF8"
                >
                  x
                </text>
                <text
                  x={toSvgX(0)}
                  y={PAD - 12}
                  textAnchor="middle"
                  className="font-mono text-xs font-bold"
                  fill="#38BDF8"
                >
                  y
                </text>

                {/* Laser Beams inside Clipped Radar */}
                <g clipPath="url(#orbital-radar-clip)">
                  {/* Beam 1 (Cyan) */}
                  {showBeam1 && beam1Pts && (
                    <line
                      key={`b1-${beamFireKey}`}
                      x1={toSvgX(beam1Pts[0].x)}
                      y1={toSvgY(beam1Pts[0].y)}
                      x2={toSvgX(beam1Pts[1].x)}
                      y2={toSvgY(beam1Pts[1].y)}
                      stroke="#22D3EE"
                      strokeWidth={beamsFired ? 3.2 : 2.5}
                      filter="url(#beam-glow)"
                      className={beamsFired ? 'animate-beam-fire' : undefined}
                    />
                  )}

                  {/* Beam 2 (Amber) */}
                  {showBeam2 && beam2Pts && (
                    <line
                      key={`b2-${beamFireKey}`}
                      x1={toSvgX(beam2Pts[0].x)}
                      y1={toSvgY(beam2Pts[0].y)}
                      x2={toSvgX(beam2Pts[1].x)}
                      y2={toSvgY(beam2Pts[1].y)}
                      stroke="#FBBF24"
                      strokeWidth={beamsFired ? 3.2 : 2.5}
                      strokeDasharray={
                        problem.solutionType === 'infinite' && beamsFired ? '9 6' : undefined
                      }
                      filter="url(#beam-glow)"
                      className={beamsFired && mode !== 'cadet' ? 'animate-beam-fire' : undefined}
                    />
                  )}
                </g>

                {/* Outer Radar Border */}
                <rect
                  x={PAD}
                  y={PAD}
                  width={PLOT_SIZE}
                  height={PLOT_SIZE}
                  fill="none"
                  stroke={shieldFlash ? '#F43F5E' : '#1E3A5F'}
                  strokeWidth={shieldFlash ? 2.5 : 1.5}
                />

                {/* Laser Emitter Cannons Mounted on Grid Edges */}
                {beam1Pts && (
                  <g transform={`translate(${toSvgX(beam1Pts[0].x)}, ${toSvgY(beam1Pts[0].y)})`}>
                    <circle r={8} fill="#083344" stroke="#22D3EE" strokeWidth={2} />
                    <circle r={3.5} fill="#67E8F9" />
                    <text
                      x={beam1Pts[0].x <= -9 ? -12 : 0}
                      y={beam1Pts[0].y >= 9 ? -12 : 16}
                      textAnchor="middle"
                      className="font-mono text-[9px] font-bold"
                      fill="#67E8F9"
                    >
                      C1
                    </text>
                  </g>
                )}

                {beam2Pts && (
                  <g transform={`translate(${toSvgX(beam2Pts[0].x)}, ${toSvgY(beam2Pts[0].y)})`}>
                    <rect
                      x={-7}
                      y={-7}
                      width={14}
                      height={14}
                      rx={3}
                      fill="#451A03"
                      stroke="#FBBF24"
                      strokeWidth={2}
                    />
                    <circle r={3} fill="#FDE68A" />
                    <text
                      x={beam2Pts[0].x <= -9 ? -12 : 0}
                      y={beam2Pts[0].y >= 9 ? -12 : 18}
                      textAnchor="middle"
                      className="font-mono text-[9px] font-bold"
                      fill="#FCD34D"
                    >
                      C2
                    </text>
                  </g>
                )}

                {/* Animated Enemy Drone on Radar */}
                {showDrone && problem.solution && !roundCleared && (
                  <g
                    transform={`translate(${toSvgX(problem.solution.x)}, ${toSvgY(problem.solution.y)})`}
                  >
                    <circle
                      r={14}
                      fill="none"
                      stroke="#F43F5E"
                      strokeWidth={1.5}
                      className="animate-drone-pulse"
                    />
                    <g className="animate-radar-spin">
                      <circle
                        r={10}
                        fill="none"
                        stroke="#FB7185"
                        strokeWidth={1.5}
                        strokeDasharray="4 3"
                      />
                    </g>
                    <polygon
                      points="0,-6 6,0 0,6 -6,0"
                      fill="#F43F5E"
                      stroke="#FFE4E6"
                      strokeWidth={1.25}
                    />
                    {mode !== 'cadet' && (
                      <text
                        x={12}
                        y={-10}
                        className="font-mono text-[10px] font-bold"
                        fill="#FDA4AF"
                      >
                        ({problem.solution.x}, {problem.solution.y})
                      </text>
                    )}
                  </g>
                )}

                {/* Missed Coordinate Marker */}
                {combatLog?.status === 'miss' && combatLog.guessedCoord && (
                  <g
                    transform={`translate(${toSvgX(combatLog.guessedCoord.x)}, ${toSvgY(combatLog.guessedCoord.y)})`}
                  >
                    <circle r={7} fill="#4C0519" stroke="#F43F5E" strokeWidth={2} />
                    <line x1={-4} y1={-4} x2={4} y2={4} stroke="#FDA4AF" strokeWidth={1.75} />
                    <line x1={4} y1={-4} x2={-4} y2={4} stroke="#FDA4AF" strokeWidth={1.75} />
                    <text
                      x={10}
                      y={14}
                      className="font-mono text-[10px] font-bold"
                      fill="#FDA4AF"
                    >
                      Shot ({combatLog.guessedCoord.x}, {combatLog.guessedCoord.y})
                    </text>
                  </g>
                )}

                {/* Particle Explosion Burst on Hit */}
                {explosion && (
                  <g
                    key={`exp-${explosion.key}`}
                    transform={`translate(${toSvgX(explosion.x)}, ${toSvgY(explosion.y)})`}
                  >
                    <circle
                      r={12}
                      fill="none"
                      stroke="#34D399"
                      strokeWidth={2.5}
                      className="animate-shockwave"
                    />
                    {EXPLOSION_SPARKS.map((sp) => (
                      <circle
                        key={sp.id}
                        r={3.2}
                        fill={sp.color}
                        className="animate-spark"
                        style={
                          {
                            '--tx': sp.tx,
                            '--ty': sp.ty,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                    {problem.solution && (
                      <text
                        x={12}
                        y={-12}
                        className="font-mono text-[11px] font-bold"
                        fill="#6EE7B7"
                      >
                        LOCKED ({problem.solution.x}, {problem.solution.y})
                      </text>
                    )}
                  </g>
                )}
              </svg>

              {/* Cloaked Target Overlay Banner in Tactical & Commander before firing */}
              {mode !== 'cadet' && !beamsFired && !isGameOver && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-slate-900/90 border border-slate-700 rounded-md px-3 py-1.5 text-[11px] font-mono text-cyan-300 whitespace-nowrap">
                  TARGET CLOAKED · COMPUTE LOCK-ON FROM EQUATIONS
                </div>
              )}

              {/* Game Over Overlay inside Radar */}
              {isGameOver && (
                <div
                  role="dialog"
                  aria-modal="false"
                  className="absolute inset-0 bg-slate-950/92 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center"
                >
                  <ShieldAlert className="w-11 h-11 text-rose-500 mb-3" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-bold text-white mb-1">
                    Shields Depleted · Mission Over
                  </h2>
                  <p className="text-sm text-slate-300 mb-5 max-w-sm">
                    Reached Wave {wave} with a final score of{' '}
                    <span className="font-mono font-bold text-emerald-400">{score}</span> (Best:{' '}
                    <span className="font-mono font-bold text-amber-300">{highScore}</span>).
                  </p>
                  <button
                    type="button"
                    onClick={() => restartMission(mode)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-cyan-400 rounded-lg hover:bg-cyan-300 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Deploy New Mission</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right Targeting Computer & AI Co-Pilot */}
        <aside className="lg:col-span-5 space-y-5">
          {/* Targeting Computer Panel */}
          <div className="bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Targeting Computer
              </h2>
              <span className="font-mono text-xs text-blue-700 dark:text-cyan-300">
                {mode === 'cadet'
                  ? 'VISUAL TRIANGULATION'
                  : mode === 'tactical'
                    ? 'ALGEBRAIC LOCK'
                    : 'HAZARD & ANOMALY'}
              </span>
            </div>

            {/* Active Equations Readout (full-width rows to prevent wrapping) */}
            <div className="grid grid-cols-1 gap-2.5 mb-5 font-mono text-sm sm:text-base font-bold tabular-nums">
              <div className="bg-slate-900 dark:bg-slate-900 border border-cyan-500/40 rounded-lg px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="font-sans text-xs font-semibold text-cyan-300 whitespace-nowrap shrink-0">
                  {mode === 'cadet' ? 'Cannon 1 (Locked)' : 'Cannon 1'}
                </span>
                <span className="text-white whitespace-nowrap">{problem.eq1Display}</span>
              </div>

              <div className="bg-slate-900 dark:bg-slate-900 border border-amber-500/40 rounded-lg px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="font-sans text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0">
                  {mode === 'cadet' ? 'Cannon 2 (Aim)' : 'Cannon 2'}
                </span>
                <span className="text-white whitespace-nowrap">
                  {mode === 'cadet'
                    ? `y = ${cannon2M === 1 ? '' : cannon2M === -1 ? '-' : cannon2M}x ${cannon2B === 0 ? '' : cannon2B > 0 ? `+ ${cannon2B}` : `- ${Math.abs(cannon2B)}`}`
                    : problem.eq2Display}
                </span>
              </div>
            </div>

            {/* Mode-Specific Controls */}
            {mode === 'cadet' ? (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Cannon 1&apos;s cyan beam is locked. Adjust Cannon 2&apos;s slope (
                  <span className="font-mono">m₂</span>) and y-intercept (
                  <span className="font-mono">b₂</span>) so both beams cross directly on the pulsing
                  drone.
                </p>

                <div className="grid grid-cols-2 gap-3">
                  {/* Slope m2 Stepper */}
                  <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                    <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                      Cannon 2 Slope (m₂)
                    </span>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={roundCleared || isGameOver || cannon2M <= -5}
                        onClick={() => {
                          setCannon2M((v) => Math.max(-5, v - 1));
                          playStepSound(soundEnabled);
                        }}
                        aria-label="Decrease Cannon 2 slope"
                        className="p-2 rounded bg-white border border-slate-200 text-slate-900 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-white dark:hover:bg-slate-700 disabled:opacity-40"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-mono text-lg font-bold text-amber-600 dark:text-amber-300 tabular-nums">
                        {cannon2M}
                      </span>
                      <button
                        type="button"
                        disabled={roundCleared || isGameOver || cannon2M >= 5}
                        onClick={() => {
                          setCannon2M((v) => Math.min(5, v + 1));
                          playStepSound(soundEnabled);
                        }}
                        aria-label="Increase Cannon 2 slope"
                        className="p-2 rounded bg-white border border-slate-200 text-slate-900 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-white dark:hover:bg-slate-700 disabled:opacity-40"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Y-Intercept b2 Stepper */}
                  <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                    <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                      Y-Intercept (b₂)
                    </span>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={roundCleared || isGameOver || cannon2B <= -9}
                        onClick={() => {
                          setCannon2B((v) => Math.max(-9, v - 1));
                          playStepSound(soundEnabled);
                        }}
                        aria-label="Decrease Cannon 2 y-intercept"
                        className="p-2 rounded bg-white border border-slate-200 text-slate-900 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-white dark:hover:bg-slate-700 disabled:opacity-40"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-mono text-lg font-bold text-amber-600 dark:text-amber-300 tabular-nums">
                        {cannon2B}
                      </span>
                      <button
                        type="button"
                        disabled={roundCleared || isGameOver || cannon2B >= 9}
                        onClick={() => {
                          setCannon2B((v) => Math.min(9, v + 1));
                          playStepSound(soundEnabled);
                        }}
                        aria-label="Increase Cannon 2 y-intercept"
                        className="p-2 rounded bg-white border border-slate-200 text-slate-900 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-white dark:hover:bg-slate-700 disabled:opacity-40"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {!roundCleared ? (
                  <button
                    type="button"
                    disabled={isGameOver}
                    onClick={handleCadetFire}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold tracking-wide text-white bg-blue-600 hover:bg-blue-700 dark:text-slate-950 dark:bg-cyan-400 dark:hover:bg-cyan-300 rounded-lg transition-colors disabled:opacity-40"
                  >
                    <Crosshair className="w-4 h-4" aria-hidden="true" />
                    <span>FIRE CROSSFIRE</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => loadNextTarget(mode, true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 dark:text-slate-950 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-lg transition-colors"
                  >
                    <span>
                      {waveClearedBanner ? `LAUNCH WAVE ${wave + 1}` : 'NEXT TARGET'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : (
              /* Tactical & Commander Modes */
              <div className="space-y-5">
                {/* Interactive Step-Helper */}
                <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Algebraic Step-Helper
                    </span>
                    {mode === 'tactical' && (
                      <div className="flex items-center gap-1 p-0.5 bg-white dark:bg-slate-950 rounded-md border border-slate-200 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => setAlgebraMethod('substitution')}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded ${
                            algebraMethod === 'substitution'
                              ? 'bg-slate-900 text-white dark:bg-cyan-400 dark:text-slate-950'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          Substitution
                        </button>
                        <button
                          type="button"
                          onClick={() => setAlgebraMethod('elimination')}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded ${
                            algebraMethod === 'elimination'
                              ? 'bg-slate-900 text-white dark:bg-cyan-400 dark:text-slate-950'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          Elimination
                        </button>
                      </div>
                    )}
                  </div>

                  {mode === 'tactical' && algebraMethod === 'substitution' && substitutionSteps ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={roundCleared || isGameOver || subStepLevel >= 1}
                          onClick={() => {
                            setSubStepLevel(1);
                            playStepSound(soundEnabled);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 dark:bg-slate-800 dark:border-cyan-500/40 dark:text-cyan-300 dark:hover:bg-slate-700 disabled:opacity-45"
                        >
                          1. Substitute y into Eq. 2
                        </button>
                        <button
                          type="button"
                          disabled={roundCleared || isGameOver || subStepLevel < 1 || subStepLevel >= 2}
                          onClick={() => {
                            setSubStepLevel(2);
                            playStepSound(soundEnabled);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 dark:bg-slate-800 dark:border-cyan-500/40 dark:text-cyan-300 dark:hover:bg-slate-700 disabled:opacity-45"
                        >
                          2. Combine Like Terms
                        </button>
                      </div>
                      {subStepLevel >= 1 && (
                        <div className="font-mono text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-slate-200 tabular-nums">
                          {substitutionSteps.substitutedEq}
                        </div>
                      )}
                      {subStepLevel >= 2 && (
                        <div className="font-mono text-xs bg-emerald-50 dark:bg-slate-950 border border-emerald-200 dark:border-emerald-500/40 rounded px-3 py-2 text-emerald-900 dark:text-emerald-300 tabular-nums">
                          {substitutionSteps.simplifiedEq}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Elimination Step-Helper */
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 gap-1.5 font-mono text-xs tabular-nums">
                        <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-1.5 flex items-center justify-between gap-2">
                          <span className="font-sans text-[11px] font-semibold text-blue-700 dark:text-cyan-300 whitespace-nowrap">
                            Cannon 1 (Std)
                          </span>
                          <span className="text-slate-900 dark:text-white whitespace-nowrap">
                            {problem.eq1.displayStandard}
                          </span>
                        </div>
                        <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-1.5 flex items-center justify-between gap-2">
                          <span className="font-sans text-[11px] font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                            Cannon 2 (Std)
                          </span>
                          <span className="text-slate-900 dark:text-white whitespace-nowrap">
                            {problem.eq2.displayStandard}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 p-0.5 bg-white dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => setElimTargetEq(1)}
                            className={`px-2 py-1 text-[11px] font-semibold rounded ${
                              elimTargetEq === 1
                                ? 'bg-slate-900 text-white dark:bg-slate-700'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            Eq. 1
                          </button>
                          <button
                            type="button"
                            onClick={() => setElimTargetEq(2)}
                            className={`px-2 py-1 text-[11px] font-semibold rounded ${
                              elimTargetEq === 2
                                ? 'bg-slate-900 text-white dark:bg-slate-700'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            Eq. 2
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-0.5">
                          <span className="font-sans text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            Multiply by
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setElimMultiplier((m) => (m - 1 === 0 ? -1 : Math.max(-6, m - 1)))
                            }
                            aria-label="Decrease multiplier"
                            className="p-1 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 min-w-[1.75rem] text-center tabular-nums">
                            {elimMultiplier}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setElimMultiplier((m) => (m + 1 === 0 ? 1 : Math.min(6, m + 1)))
                            }
                            aria-label="Increase multiplier"
                            className="p-1 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={roundCleared || isGameOver}
                          onClick={handleRunElimination}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-amber-950 bg-amber-300 rounded hover:bg-amber-200 dark:text-slate-950 dark:bg-amber-400 dark:hover:bg-amber-300 disabled:opacity-45"
                        >
                          <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Scale &amp; Add</span>
                        </button>
                      </div>

                      {elimOutcome && (
                        <div
                          className={`rounded border px-3 py-2 text-xs ${
                            elimOutcome.validElimination
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/60 dark:border-emerald-500/40 dark:text-emerald-200'
                              : 'bg-white border-slate-200 text-slate-700 dark:bg-slate-950 dark:border-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <p className="font-mono font-semibold mb-1 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="whitespace-nowrap">{elimOutcome.scaledEqLabel}</span>
                            <span aria-hidden="true">→</span>
                            <span className="whitespace-nowrap">Sum: {elimOutcome.sumEqLabel}</span>
                          </p>
                          <p>{elimOutcome.feedback}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Coordinate Lock-On Inputs & Fire Controls */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAlgebraicFire('unique');
                  }}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="orbital-x"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Lock-On X
                      </label>
                      <input
                        id="orbital-x"
                        type="text"
                        disabled={roundCleared || isGameOver}
                        value={inputX}
                        onChange={(e) => setInputX(e.target.value)}
                        placeholder="e.g. 2"
                        className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 dark:focus:ring-cyan-400 disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="orbital-y"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Lock-On Y
                      </label>
                      <input
                        id="orbital-y"
                        type="text"
                        disabled={roundCleared || isGameOver}
                        value={inputY}
                        onChange={(e) => setInputY(e.target.value)}
                        placeholder="e.g. -3"
                        className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 dark:focus:ring-cyan-400 disabled:opacity-50"
                      />
                    </div>
                  </div>

                  {!roundCleared && (
                    <button
                      type="submit"
                      disabled={isGameOver}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold tracking-wide text-white bg-blue-600 hover:bg-blue-700 dark:text-slate-950 dark:bg-cyan-400 dark:hover:bg-cyan-300 rounded-lg transition-colors disabled:opacity-40"
                    >
                      <Crosshair className="w-4 h-4" aria-hidden="true" />
                      <span>FIRE CROSSFIRE</span>
                    </button>
                  )}
                </form>

                {/* Commander Special Anomaly Actions */}
                {mode === 'commander' && !roundCleared && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isGameOver}
                      onClick={() => handleAlgebraicFire('none')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-bold text-amber-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 dark:text-amber-200 dark:bg-amber-950/60 dark:border-amber-500/40 dark:hover:bg-amber-900/60 rounded-lg transition-colors disabled:opacity-40"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>JAM PARALLEL (No Solution)</span>
                    </button>
                    <button
                      type="button"
                      disabled={isGameOver}
                      onClick={() => handleAlgebraicFire('infinite')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-bold text-blue-900 bg-blue-50 border border-blue-300 hover:bg-blue-100 dark:text-cyan-200 dark:bg-cyan-950/60 dark:border-cyan-500/40 dark:hover:bg-cyan-900/60 rounded-lg transition-colors disabled:opacity-40"
                    >
                      <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>SYNC OVERLAP (Infinite)</span>
                    </button>
                  </div>
                )}

                {roundCleared && (
                  <button
                    type="button"
                    onClick={() => loadNextTarget(mode, true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 dark:text-slate-950 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-lg transition-colors"
                  >
                    <span>
                      {waveClearedBanner ? `LAUNCH WAVE ${wave + 1}` : 'NEXT TARGET'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {/* Combat Status & Wave Bonus Banner */}
            {combatLog && (
              <div
                role="status"
                aria-live="polite"
                className={`mt-4 rounded-lg border p-3.5 text-xs sm:text-sm ${
                  combatLog.status === 'hit'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950 dark:bg-emerald-950/60 dark:border-emerald-500/50 dark:text-emerald-100'
                    : combatLog.status === 'miss'
                      ? 'bg-red-50 border-red-200 text-red-950 dark:bg-rose-950/60 dark:border-rose-500/50 dark:text-rose-100'
                      : 'bg-slate-50 border-slate-200 text-slate-900 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-bold mb-1">
                  <span>{combatLog.title}</span>
                  {combatLog.status === 'hit' && lastPointsAwarded > 0 && (
                    <span className="font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                      +{lastPointsAwarded} PTS
                    </span>
                  )}
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {combatLog.message}
                </p>
                {waveClearedBanner && (
                  <p className="mt-2 font-semibold text-amber-700 dark:text-amber-300">
                    WAVE {wave} CLEARED! +1 Shield integrity restored.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Ship's Tactical AI Co-Pilot (Gemini Hint) */}
          <div className="bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 transition-colors">
            <div className="flex items-center justify-between gap-4 mb-2.5">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="w-4 h-4 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Tactical AI Co-Pilot
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">Preserves combo</span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
              Request a single algebraic clue from the ship&apos;s Gemini co-pilot without revealing
              target coordinates.
            </p>

            <button
              type="button"
              disabled={roundCleared || isGameOver || hintLoading}
              onClick={handleRequestHint}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-amber-950 bg-amber-100 border border-amber-300 hover:bg-amber-200 dark:bg-amber-300 dark:border-amber-300 dark:hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {hintLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Scanning telemetry...</span>
                </>
              ) : (
                <>
                  <Lightbulb className="w-4 h-4" aria-hidden="true" />
                  <span>Hint: Request Co-Pilot Clue</span>
                </>
              )}
            </button>

            {hintText && (
              <div className="mt-4 bg-amber-50 dark:bg-slate-900 border border-amber-200 dark:border-amber-400/40 rounded-lg p-3.5 text-sm text-slate-800 dark:text-amber-100 leading-relaxed">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-300 mb-1">
                  Co-Pilot Transmission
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
