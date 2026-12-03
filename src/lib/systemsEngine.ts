import { formatRational, reduceFraction, type Rational } from './slopeEngine';

export type SystemsDifficulty = 'warmup' | 'standard' | 'challenge';

export type SystemSolutionType = 'unique' | 'none' | 'infinite';

export interface LinearEq {
  // Represents Ax + By = C
  A: number;
  B: number;
  C: number;
  // Slope-intercept representation when B !== 0
  m: Rational;
  b: Rational;
  displaySlopeIntercept: string;
  displayStandard: string;
}

export interface SystemsProblem {
  id: string;
  difficulty: SystemsDifficulty;
  eq1: LinearEq;
  eq2: LinearEq;
  eq1Display: string;
  eq2Display: string;
  solutionType: SystemSolutionType;
  solution: { x: number; y: number } | null;
  standardCode: string;
}

export interface EliminationOutcome {
  validElimination: boolean;
  eliminatedVar: 'x' | 'y' | null;
  scaledEqLabel: string;
  sumEqLabel: string;
  resultingType: SystemSolutionType | 'linear';
  feedback: string;
}

function formatVarTerm(coeff: number, variable: string, isLeading: boolean): string {
  const abs = Math.abs(coeff);
  const mag = abs === 1 ? '' : String(abs);
  if (isLeading) {
    return coeff < 0 ? `-${mag}${variable}` : `${mag}${variable}`;
  }
  return coeff < 0 ? ` - ${mag}${variable}` : ` + ${mag}${variable}`;
}

export function formatStandardForm(A: number, B: number, C: number): string {
  const parts: string[] = [];
  if (A !== 0) {
    parts.push(formatVarTerm(A, 'x', true));
  }
  if (B !== 0) {
    parts.push(formatVarTerm(B, 'y', parts.length === 0));
  }
  if (parts.length === 0) {
    parts.push('0');
  }
  return `${parts.join('')} = ${C}`;
}

export function formatSlopeInterceptFromRational(m: Rational, b: Rational): string {
  const rm = reduceFraction(m.num, m.den);
  const rb = reduceFraction(b.num, b.den);

  let mPart = '';
  if (rm.num === 0) {
    return `y = ${formatRational(rb)}`;
  } else if (rm.den === 1) {
    if (rm.num === 1) mPart = 'x';
    else if (rm.num === -1) mPart = '-x';
    else mPart = `${rm.num}x`;
  } else {
    mPart = `(${rm.num}/${rm.den})x`;
  }

  if (rb.num === 0) {
    return `y = ${mPart}`;
  }
  const absB: Rational = { num: Math.abs(rb.num), den: rb.den };
  return rb.num > 0
    ? `y = ${mPart} + ${formatRational(absB)}`
    : `y = ${mPart} - ${formatRational(absB)}`;
}

function makeLinearEqFromSlopeIntercept(m: number, b: number): LinearEq {
  // y = mx + b  =>  -mx + y = b
  const A = -m;
  const B = 1;
  const C = b;
  const rm: Rational = { num: m, den: 1 };
  const rb: Rational = { num: b, den: 1 };
  return {
    A,
    B,
    C,
    m: rm,
    b: rb,
    displaySlopeIntercept: formatSlopeInterceptFromRational(rm, rb),
    displayStandard: formatStandardForm(A, B, C),
  };
}

function makeLinearEqFromStandard(A: number, B: number, C: number): LinearEq {
  const rm = B !== 0 ? reduceFraction(-A, B) : { num: 0, den: 1 };
  const rb = B !== 0 ? reduceFraction(C, B) : { num: 0, den: 1 };
  return {
    A,
    B,
    C,
    m: rm,
    b: rb,
    displaySlopeIntercept: formatSlopeInterceptFromRational(rm, rb),
    displayStandard: formatStandardForm(A, B, C),
  };
}

export function formatSubstitutionStep(eq1: LinearEq, eq2: LinearEq): {
  substitutedEq: string;
  simplifiedEq: string;
} {
  // eq1 is y = m*x + b (integer m, b), eq2 is Ax + By = C
  const m = eq1.m.num;
  const b = eq1.b.num;
  const mExpr = formatSlopeInterceptFromRational(eq1.m, eq1.b).replace('y = ', '');
  const bSignPart =
    eq2.B === 1
      ? `+ (${mExpr})`
      : eq2.B === -1
        ? `- (${mExpr})`
        : eq2.B > 0
          ? `+ ${eq2.B}(${mExpr})`
          : `- ${Math.abs(eq2.B)}(${mExpr})`;

  const substitutedEq = `${formatVarTerm(eq2.A, 'x', true)} ${bSignPart} = ${eq2.C}`;

  const combinedX = eq2.A + eq2.B * m;
  const combinedConst = eq2.B * b;
  const leftSide =
    combinedConst === 0
      ? formatVarTerm(combinedX, 'x', true)
      : combinedConst > 0
        ? `${formatVarTerm(combinedX, 'x', true)} + ${combinedConst}`
        : `${formatVarTerm(combinedX, 'x', true)} - ${Math.abs(combinedConst)}`;

  return {
    substitutedEq,
    simplifiedEq: `${leftSide} = ${eq2.C}`,
  };
}

export function applyEliminationMultiplier(
  targetEqIndex: 1 | 2,
  multiplier: number,
  eq1: LinearEq,
  eq2: LinearEq
): EliminationOutcome {
  if (multiplier === 0 || !Number.isInteger(multiplier)) {
    return {
      validElimination: false,
      eliminatedVar: null,
      scaledEqLabel: '',
      sumEqLabel: '',
      resultingType: 'linear',
      feedback: 'Choose a non-zero integer multiplier.',
    };
  }

  const s1 = targetEqIndex === 1 ? multiplier : 1;
  const s2 = targetEqIndex === 2 ? multiplier : 1;

  const scaledEq = targetEqIndex === 1 ? eq1 : eq2;
  const scaledA = scaledEq.A * multiplier;
  const scaledB = scaledEq.B * multiplier;
  const scaledC = scaledEq.C * multiplier;
  const scaledEqLabel = formatStandardForm(scaledA, scaledB, scaledC);

  const sumA = eq1.A * s1 + eq2.A * s2;
  const sumB = eq1.B * s1 + eq2.B * s2;
  const sumC = eq1.C * s1 + eq2.C * s2;
  const sumEqLabel = formatStandardForm(sumA, sumB, sumC);

  if (sumA === 0 && sumB === 0) {
    if (sumC === 0) {
      return {
        validElimination: true,
        eliminatedVar: 'x',
        scaledEqLabel,
        sumEqLabel,
        resultingType: 'infinite',
        feedback: `Both variables eliminated leaving 0 = 0 (always true)! The two equations represent the exact same line: Infinite Solutions.`,
      };
    }
    return {
      validElimination: true,
      eliminatedVar: 'x',
      scaledEqLabel,
      sumEqLabel,
      resultingType: 'none',
      feedback: `Both variables eliminated leaving 0 = ${sumC} (contradiction)! The lines are parallel and never cross: No Solution.`,
    };
  }

  if (sumA === 0 && sumB !== 0) {
    return {
      validElimination: true,
      eliminatedVar: 'x',
      scaledEqLabel,
      sumEqLabel,
      resultingType: 'linear',
      feedback: `x eliminated cleanly! Adding the equations gives ${sumEqLabel}. Solve for y, then substitute back to find x.`,
    };
  }

  if (sumB === 0 && sumA !== 0) {
    return {
      validElimination: true,
      eliminatedVar: 'y',
      scaledEqLabel,
      sumEqLabel,
      resultingType: 'linear',
      feedback: `y eliminated cleanly! Adding the equations gives ${sumEqLabel}. Solve for x, then substitute back to find y.`,
    };
  }

  return {
    validElimination: false,
    eliminatedVar: null,
    scaledEqLabel,
    sumEqLabel,
    resultingType: 'linear',
    feedback: `Multiplying Eq. ${targetEqIndex} by ${multiplier} gives ${scaledEqLabel}, and adding yields ${sumEqLabel} (neither variable cancelled). Pick a multiplier that creates opposite coefficients.`,
  };
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickNonZero(min: number, max: number, exclude: number[] = []): number {
  for (let i = 0; i < 40; i++) {
    const val = randInt(min, max);
    if (val !== 0 && !exclude.includes(val)) return val;
  }
  return 2;
}

export function createSignatureSystemsProblem(): SystemsProblem {
  // Warm-Up signature: y = 2x - 1 and y = -x + 5 -> (2, 3)
  const eq1 = makeLinearEqFromSlopeIntercept(2, -1);
  const eq2 = makeLinearEqFromSlopeIntercept(-1, 5);
  return {
    id: 'sig-sys-1',
    difficulty: 'warmup',
    eq1,
    eq2,
    eq1Display: eq1.displaySlopeIntercept,
    eq2Display: eq2.displaySlopeIntercept,
    solutionType: 'unique',
    solution: { x: 2, y: 3 },
    standardCode: 'CA CCSS A-REI.C.6',
  };
}

export function generateSystemsProblem(
  difficulty: SystemsDifficulty,
  previousKey?: string
): SystemsProblem {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (difficulty === 'warmup') {
      const solX = randInt(-6, 6);
      const solY = randInt(-6, 6);
      const m1 = pickNonZero(-3, 3);
      const m2 = pickNonZero(-3, 3, [m1]);
      const b1 = solY - m1 * solX;
      const b2 = solY - m2 * solX;
      if (Math.abs(b1) > 8 || Math.abs(b2) > 8) continue;

      const eq1 = makeLinearEqFromSlopeIntercept(m1, b1);
      const eq2 = makeLinearEqFromSlopeIntercept(m2, b2);
      const key = `${eq1.displaySlopeIntercept}|${eq2.displaySlopeIntercept}`;
      if (previousKey && key === previousKey) continue;

      return {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        difficulty,
        eq1,
        eq2,
        eq1Display: eq1.displaySlopeIntercept,
        eq2Display: eq2.displaySlopeIntercept,
        solutionType: 'unique',
        solution: { x: solX, y: solY },
        standardCode: 'CA CCSS A-REI.C.6',
      };
    }

    if (difficulty === 'standard') {
      // Eq 1: y = mx + b, Eq 2: Ax + By = C
      const solX = randInt(-6, 6);
      const solY = randInt(-6, 6);
      const m = pickNonZero(-3, 3);
      const b = solY - m * solX;
      if (Math.abs(b) > 8) continue;

      const A = pickNonZero(-4, 4);
      const B = pickNonZero(-4, 4);
      // Ensure non-parallel: -A/B != m => A + B*m != 0
      if (A + B * m === 0) continue;
      const C = A * solX + B * solY;
      if (Math.abs(C) > 24) continue;

      const eq1 = makeLinearEqFromSlopeIntercept(m, b);
      const eq2 = makeLinearEqFromStandard(A, B, C);
      const key = `${eq1.displaySlopeIntercept}|${eq2.displayStandard}`;
      if (previousKey && key === previousKey) continue;

      return {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        difficulty,
        eq1,
        eq2,
        eq1Display: eq1.displaySlopeIntercept,
        eq2Display: eq2.displayStandard,
        solutionType: 'unique',
        solution: { x: solX, y: solY },
        standardCode: 'CA CCSS A-REI.C.6',
      };
    }

    // Challenge: Both Ax + By = C, mixing unique (60%), parallel 'none' (20%), identical 'infinite' (20%)
    const roll = Math.random();
    if (roll < 0.22) {
      // Parallel lines ('No Solution')
      const A1 = pickNonZero(-4, 4);
      const B1 = pickNonZero(-4, 4);
      const b1Int = randInt(-5, 5);
      const C1 = B1 * b1Int; // Ensures nice intercept inside grid
      const k = pickNonZero(-3, 3, [1]);
      const A2 = A1 * k;
      const B2 = B1 * k;
      const shift = pickNonZero(-4, 4);
      const C2 = B2 * (b1Int + shift);
      if (Math.abs(C1) > 24 || Math.abs(C2) > 28) continue;

      const eq1 = makeLinearEqFromStandard(A1, B1, C1);
      const eq2 = makeLinearEqFromStandard(A2, B2, C2);
      const key = `${eq1.displayStandard}|${eq2.displayStandard}`;
      if (previousKey && key === previousKey) continue;

      return {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        difficulty,
        eq1,
        eq2,
        eq1Display: eq1.displayStandard,
        eq2Display: eq2.displayStandard,
        solutionType: 'none',
        solution: null,
        standardCode: 'CA CCSS A-REI.C.6',
      };
    }

    if (roll < 0.44) {
      // Identical lines ('Infinite Solutions')
      const A1 = pickNonZero(-4, 4);
      const B1 = pickNonZero(-4, 4);
      const b1Int = randInt(-6, 6);
      const C1 = B1 * b1Int;
      const k = pickNonZero(-3, 3, [1]);
      const A2 = A1 * k;
      const B2 = B1 * k;
      const C2 = C1 * k;
      if (Math.abs(C1) > 24 || Math.abs(C2) > 28) continue;

      const eq1 = makeLinearEqFromStandard(A1, B1, C1);
      const eq2 = makeLinearEqFromStandard(A2, B2, C2);
      const key = `${eq1.displayStandard}|${eq2.displayStandard}`;
      if (previousKey && key === previousKey) continue;

      return {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        difficulty,
        eq1,
        eq2,
        eq1Display: eq1.displayStandard,
        eq2Display: eq2.displayStandard,
        solutionType: 'infinite',
        solution: null,
        standardCode: 'CA CCSS A-REI.C.6',
      };
    }

    // Unique integer intersection in Ax + By = C
    const solX = randInt(-6, 6);
    const solY = randInt(-6, 6);
    const A1 = pickNonZero(-4, 4);
    const B1 = pickNonZero(-4, 4);
    const A2 = pickNonZero(-4, 4);
    const B2 = pickNonZero(-4, 4);
    if (A1 * B2 - A2 * B1 === 0) continue; // determinant != 0
    const C1 = A1 * solX + B1 * solY;
    const C2 = A2 * solX + B2 * solY;
    if (Math.abs(C1) > 24 || Math.abs(C2) > 24) continue;

    const eq1 = makeLinearEqFromStandard(A1, B1, C1);
    const eq2 = makeLinearEqFromStandard(A2, B2, C2);
    const key = `${eq1.displayStandard}|${eq2.displayStandard}`;
    if (previousKey && key === previousKey) continue;

    return {
      id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      difficulty,
      eq1,
      eq2,
      eq1Display: eq1.displayStandard,
      eq2Display: eq2.displayStandard,
      solutionType: 'unique',
      solution: { x: solX, y: solY },
      standardCode: 'CA CCSS A-REI.C.6',
    };
  }

  return createSignatureSystemsProblem();
}

export function getLinePerimeterEndpoints(
  A: number,
  B: number,
  C: number
): [{ x: number; y: number }, { x: number; y: number }] | null {
  const candidates: Array<{ x: number; y: number }> = [];
  const eps = 1e-6;

  if (B !== 0) {
    // x = -10 and x = 10
    const yAtLeft = (C - A * -10) / B;
    if (yAtLeft >= -10 - eps && yAtLeft <= 10 + eps) {
      candidates.push({ x: -10, y: Math.max(-10, Math.min(10, yAtLeft)) });
    }
    const yAtRight = (C - A * 10) / B;
    if (yAtRight >= -10 - eps && yAtRight <= 10 + eps) {
      candidates.push({ x: 10, y: Math.max(-10, Math.min(10, yAtRight)) });
    }
  }

  if (A !== 0) {
    // y = -10 and y = 10
    const xAtBottom = (C - B * -10) / A;
    if (xAtBottom >= -10 - eps && xAtBottom <= 10 + eps) {
      candidates.push({ x: Math.max(-10, Math.min(10, xAtBottom)), y: -10 });
    }
    const xAtTop = (C - B * 10) / A;
    if (xAtTop >= -10 - eps && xAtTop <= 10 + eps) {
      candidates.push({ x: Math.max(-10, Math.min(10, xAtTop)), y: 10 });
    }
  }

  // Deduplicate corners
  const unique: Array<{ x: number; y: number }> = [];
  for (const pt of candidates) {
    if (!unique.some((u) => Math.hypot(u.x - pt.x, u.y - pt.y) < 1e-3)) {
      unique.push(pt);
    }
  }

  if (unique.length < 2) return null;
  unique.sort((p1, p2) => p1.x - p2.x || p1.y - p2.y);
  return [unique[0], unique[unique.length - 1]];
}

