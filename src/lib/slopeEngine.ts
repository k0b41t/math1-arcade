export type SlopeDifficulty = 'warmup' | 'standard' | 'challenge';

export interface GridPoint {
  x: number;
  y: number;
  label?: string;
}

export interface Rational {
  num: number; // signed numerator
  den: number; // positive denominator >= 1
}

export interface SlopeProblem {
  id: string;
  difficulty: SlopeDifficulty;
  trueM: Rational;
  trueB: number;
  targets: GridPoint[];
  hazards: GridPoint[];
  standardCodes: string[];
}

export interface ShotEvaluation {
  hitAllTargets: boolean;
  slopeMatches: boolean;
  interceptMatches: boolean;
  hitHazards: GridPoint[];
  missedTargets: GridPoint[];
  feedbackTitle: string;
  feedbackMessage: string;
  trianglePoints: [GridPoint, GridPoint] | null;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function reduceFraction(num: number, den: number): Rational {
  if (den === 0) {
    return { num: 0, den: 1 };
  }
  if (num === 0) {
    return { num: 0, den: 1 };
  }
  const sign = den < 0 ? -1 : 1;
  const n = num * sign;
  const d = Math.abs(den);
  const divisor = gcd(n, d);
  return { num: n / divisor, den: d / divisor };
}

export function rationalsEqual(a: Rational, b: Rational): boolean {
  const ra = reduceFraction(a.num, a.den);
  const rb = reduceFraction(b.num, b.den);
  return ra.num === rb.num && ra.den === rb.den;
}

export function formatRational(r: Rational): string {
  const reduced = reduceFraction(r.num, r.den);
  if (reduced.den === 1) return String(reduced.num);
  return `${reduced.num}/${reduced.den}`;
}

export function formatLinearEquation(m: Rational, b: number): string {
  const rm = reduceFraction(m.num, m.den);
  let slopePart = '';
  if (rm.num === 0) {
    return `y = ${b}`;
  } else if (rm.den === 1) {
    if (rm.num === 1) slopePart = 'x';
    else if (rm.num === -1) slopePart = '-x';
    else slopePart = `${rm.num}x`;
  } else {
    slopePart = `(${rm.num}/${rm.den})x`;
  }

  if (b === 0) return `y = ${slopePart}`;
  return b > 0 ? `y = ${slopePart} + ${b}` : `y = ${slopePart} - ${Math.abs(b)}`;
}

export function parseSlopeInput(raw: string): { valid: boolean; value: Rational | null } {
  const cleaned = raw.replace(/\s+/g, '');
  if (!cleaned) return { valid: false, value: null };

  if (cleaned.includes('/')) {
    const parts = cleaned.split('/');
    if (parts.length !== 2) return { valid: false, value: null };
    const n = Number(parts[0]);
    const d = Number(parts[1]);
    if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) {
      return { valid: false, value: null };
    }
    return { valid: true, value: reduceFraction(n, d) };
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) return { valid: false, value: null };
  if (Number.isInteger(num)) {
    return { valid: true, value: { num, den: 1 } };
  }
  // Support finite decimals like 0.5 or -1.5 by converting to fraction
  const str = String(num);
  const decIdx = str.indexOf('.');
  if (decIdx >= 0) {
    const decimals = str.length - decIdx - 1;
    if (decimals <= 3) {
      const scale = Math.pow(10, decimals);
      return { valid: true, value: reduceFraction(Math.round(num * scale), scale) };
    }
  }
  return { valid: false, value: null };
}

export function parseInterceptInput(raw: string): { valid: boolean; value: number | null } {
  const cleaned = raw.replace(/\s+/g, '');
  if (!cleaned) return { valid: false, value: null };
  const num = Number(cleaned);
  if (!Number.isInteger(num) || num < -20 || num > 20) {
    return { valid: false, value: null };
  }
  return { valid: true, value: num };
}

export function evaluateShot(
  problem: SlopeProblem,
  playerM: Rational,
  playerB: number
): ShotEvaluation {
  const slopeMatches = rationalsEqual(playerM, problem.trueM);
  const interceptMatches = playerB === problem.trueB;
  const hitAllTargets = slopeMatches && interceptMatches;

  const pmVal = playerM.num / playerM.den;

  const hitHazards = problem.hazards.filter((h) => {
    const yOnLine = pmVal * h.x + playerB;
    return Math.abs(yOnLine - h.y) < 1e-6;
  });

  const missedTargets = problem.targets.filter((t) => {
    const yOnLine = pmVal * t.x + playerB;
    return Math.abs(yOnLine - t.y) > 1e-6;
  });

  const sortedTargets = [...problem.targets].sort((a, b) => a.x - b.x);
  const trianglePoints: [GridPoint, GridPoint] | null =
    sortedTargets.length >= 2 ? [sortedTargets[0], sortedTargets[1]] : null;

  if (hitAllTargets) {
    return {
      hitAllTargets: true,
      slopeMatches: true,
      interceptMatches: true,
      hitHazards: [],
      missedTargets: [],
      feedbackTitle: 'Direct Hit! Line Locked',
      feedbackMessage: `Laser aligned cleanly on ${formatLinearEquation(problem.trueM, problem.trueB)} through all target nodes.`,
      trianglePoints: null,
    };
  }

  const hazardNote =
    hitHazards.length > 0
      ? ` Hazard struck at (${hitHazards[0].x}, ${hitHazards[0].y})!`
      : '';

  if (slopeMatches && !interceptMatches) {
    return {
      hitAllTargets: false,
      slopeMatches: true,
      interceptMatches: false,
      hitHazards,
      missedTargets,
      feedbackTitle: 'Slope Matched, Check Y-Intercept',
      feedbackMessage: `Your slope m = ${formatRational(playerM)} is parallel to the target line, but b = ${playerB} missed the targets.${hazardNote} Adjust b so the line crosses the y-axis at the right height.`,
      trianglePoints,
    };
  }

  if (!slopeMatches && interceptMatches && trianglePoints) {
    const [p1, p2] = trianglePoints;
    const rise = p2.y - p1.y;
    const run = p2.x - p1.x;
    return {
      hitAllTargets: false,
      slopeMatches: false,
      interceptMatches: true,
      hitHazards,
      missedTargets,
      feedbackTitle: 'Y-Intercept Matched, Adjust Slope',
      feedbackMessage: `Your y-intercept b = ${playerB} is right, but m = ${formatRational(playerM)} missed.${hazardNote} Inspect the rise/run triangle from (${p1.x}, ${p1.y}) to (${p2.x}, ${p2.y}): rise = ${rise}, run = ${run}.`,
      trianglePoints,
    };
  }

  if (trianglePoints) {
    const [p1, p2] = trianglePoints;
    const rise = p2.y - p1.y;
    const run = p2.x - p1.x;
    return {
      hitAllTargets: false,
      slopeMatches: false,
      interceptMatches: false,
      hitHazards,
      missedTargets,
      feedbackTitle: hitHazards.length > 0 ? 'Hazard Struck — Missed Targets' : 'Laser Missed Targets',
      feedbackMessage: `Shot y = ${formatLinearEquation(playerM, playerB).replace('y = ', '')} missed.${hazardNote} Check the rise/run triangle from (${p1.x}, ${p1.y}) to (${p2.x}, ${p2.y}): Δy = ${rise}, Δx = ${run}.`,
      trianglePoints,
    };
  }

  return {
    hitAllTargets: false,
    slopeMatches,
    interceptMatches,
    hitHazards,
    missedTargets,
    feedbackTitle: 'Laser Missed Targets',
    feedbackMessage: `Check both slope (m = rise/run) and y-intercept (b) against the target coordinates.${hazardNote}`,
    trianglePoints: null,
  };
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

const FRACTION_SLOPES: Rational[] = [
  { num: 1, den: 2 },
  { num: -1, den: 2 },
  { num: 1, den: 3 },
  { num: -1, den: 3 },
  { num: 2, den: 3 },
  { num: -2, den: 3 },
  { num: 1, den: 4 },
  { num: -1, den: 4 },
  { num: 3, den: 4 },
  { num: -3, den: 4 },
  { num: 3, den: 2 },
  { num: -3, den: 2 },
  { num: 4, den: 3 },
  { num: -4, den: 3 },
  { num: 2, den: 5 },
  { num: -2, den: 5 },
  { num: 3, den: 5 },
  { num: -3, den: 5 },
];

const INTEGER_SLOPES: Rational[] = [
  { num: 1, den: 1 },
  { num: -1, den: 1 },
  { num: 2, den: 1 },
  { num: -2, den: 1 },
  { num: 3, den: 1 },
  { num: -3, den: 1 },
  { num: 4, den: 1 },
  { num: -4, den: 1 },
];

export function createSignatureSlopeProblem(): SlopeProblem {
  return {
    id: 'sig-slope-1',
    difficulty: 'warmup',
    trueM: { num: 2, den: 1 },
    trueB: -3,
    targets: [
      { x: -2, y: -7, label: 'A' },
      { x: 1, y: -1, label: 'B' },
      { x: 4, y: 5, label: 'C' },
    ],
    hazards: [
      { x: -3, y: 2 },
      { x: 3, y: 1 },
    ],
    standardCodes: ['CA CCSS F-IF.B.4', 'CA CCSS F-LE.A.2'],
  };
}

export function generateSlopeProblem(
  difficulty: SlopeDifficulty,
  previousEq?: string
): SlopeProblem {
  for (let attempt = 0; attempt < 60; attempt++) {
    const slopePool =
      difficulty === 'warmup'
        ? INTEGER_SLOPES
        : difficulty === 'standard'
          ? FRACTION_SLOPES
          : [...FRACTION_SLOPES, ...INTEGER_SLOPES];

    const m = pickRandom(slopePool);
    const b = randInt(-6, 6);
    const eqStr = formatLinearEquation(m, b);
    if (previousEq && eqStr === previousEq) continue;

    // Collect all integer lattice points on y = (m.num/m.den)*x + b within [-9, 9] x [-9, 9]
    const validPoints: GridPoint[] = [];
    for (let x = -9; x <= 9; x++) {
      if ((m.num * x) % m.den !== 0) continue;
      const y = (m.num * x) / m.den + b;
      if (Number.isInteger(y) && y >= -9 && y <= 9) {
        validPoints.push({ x, y });
      }
    }

    const neededTargets = difficulty === 'challenge' ? 2 : validPoints.length >= 3 ? randInt(2, 3) : 2;
    if (validPoints.length < neededTargets) continue;

    // Prefer spreading points across negative and positive x without always giving away (0, b) in standard/challenge
    const nonIntercept = validPoints.filter((p) => p.x !== 0);
    const poolForPick =
      difficulty !== 'warmup' && nonIntercept.length >= neededTargets ? nonIntercept : validPoints;

    let chosen: GridPoint[] = [];
    if (neededTargets === 2) {
      const first = poolForPick[0];
      const last = poolForPick[poolForPick.length - 1];
      const mid = poolForPick[Math.floor(poolForPick.length / 2)];
      chosen = poolForPick.length >= 3 && Math.random() > 0.4 ? [first, last] : [first, mid];
      if (chosen[0].x === chosen[1].x) continue;
    } else {
      const idx1 = 0;
      const idx2 = Math.floor(poolForPick.length / 2);
      const idx3 = poolForPick.length - 1;
      if (idx1 === idx2 || idx2 === idx3) continue;
      chosen = [poolForPick[idx1], poolForPick[idx2], poolForPick[idx3]];
    }

    const labels = ['A', 'B', 'C'];
    const targets: GridPoint[] = chosen.map((pt, i) => ({
      x: pt.x,
      y: pt.y,
      label: labels[i],
    }));

    // Generate 1 or 2 red hazard points strictly OFF the true line (ideally near the line to be meaningful traps)
    const hazardCount = randInt(1, 2);
    const hazards: GridPoint[] = [];
    for (let hAttempt = 0; hAttempt < 40 && hazards.length < hazardCount; hAttempt++) {
      const hx = randInt(-8, 8);
      const trueYAtHx = (m.num / m.den) * hx + b;
      const offset = pickRandom([-3, -2, -1, 1, 2, 3]);
      const hy = Math.round(trueYAtHx) + offset;
      if (hy < -9 || hy > 9) continue;
      if (Math.abs((m.num / m.den) * hx + b - hy) < 0.5) continue;
      if (targets.some((t) => t.x === hx && t.y === hy)) continue;
      if (hazards.some((h) => h.x === hx && h.y === hy)) continue;
      hazards.push({ x: hx, y: hy });
    }
    if (hazards.length === 0) continue;

    return {
      id: `slope-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      difficulty,
      trueM: m,
      trueB: b,
      targets,
      hazards,
      standardCodes: ['CA CCSS F-IF.B.4', 'CA CCSS F-LE.A.2'],
    };
  }

  return createSignatureSlopeProblem();
}
