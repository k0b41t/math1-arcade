export type DifficultyLevel = 'warmup' | 'standard' | 'master';

export interface DistNode {
  kind: 'dist';
  factor: number;
  innerX: number;
  innerConst: number;
}

export interface TermNode {
  kind: 'term';
  coeff: number;
  isVar: boolean;
}

export type ExprNode = DistNode | TermNode;

export interface EquationState {
  left: ExprNode[];
  right: ExprNode[];
}

export interface StepRecord {
  id: number;
  operationLabel: string;
  bothSidesBadge: string | null;
  resultingEquation: string;
}

export type OperationKind =
  | 'distribute'
  | 'combine'
  | 'add'
  | 'subtract'
  | 'multiply'
  | 'divide';

export interface ApplyStepResult {
  valid: boolean;
  nextState: EquationState;
  operationLabel: string;
  bothSidesBadge: string | null;
  feedbackTitle: string;
  feedbackMessage: string;
  solved: boolean;
  solvedValue: number | null;
}

export interface GeneratedProblem {
  id: string;
  difficulty: DifficultyLevel;
  initialState: EquationState;
  solution: number;
  standardCode: string;
  skillsTested: string[];
}

function formatVarTerm(coeff: number, isLeading: boolean): string {
  const abs = Math.abs(coeff);
  const coeffStr = abs === 1 ? '' : String(abs);
  if (isLeading) {
    return coeff < 0 ? `-${coeffStr}x` : `${coeffStr}x`;
  }
  return coeff < 0 ? ` - ${coeffStr}x` : ` + ${coeffStr}x`;
}

function formatConstTerm(value: number, isLeading: boolean): string {
  const abs = Math.abs(value);
  if (isLeading) {
    return value < 0 ? `-${abs}` : `${abs}`;
  }
  return value < 0 ? ` - ${abs}` : ` + ${abs}`;
}

export function formatDistNode(node: DistNode, isLeading: boolean): string {
  const innerLeft = formatVarTerm(node.innerX, true);
  const innerRight = node.innerConst === 0 ? '' : formatConstTerm(node.innerConst, false);
  const inner = `${innerLeft}${innerRight}`;
  const absFactor = Math.abs(node.factor);
  const factorStr = absFactor === 1 ? '' : String(absFactor);

  if (isLeading) {
    return node.factor < 0 ? `-${factorStr}(${inner})` : `${factorStr}(${inner})`;
  }
  return node.factor < 0 ? ` - ${factorStr}(${inner})` : ` + ${factorStr}(${inner})`;
}

export function formatSide(nodes: ExprNode[]): string {
  if (nodes.length === 0) return '0';

  const parts: string[] = [];
  nodes.forEach((node, idx) => {
    const isLeading = idx === 0;
    if (node.kind === 'dist') {
      parts.push(formatDistNode(node, isLeading));
    } else if (node.isVar) {
      parts.push(formatVarTerm(node.coeff, isLeading));
    } else {
      parts.push(formatConstTerm(node.coeff, isLeading));
    }
  });

  return parts.join('');
}

export function formatEquation(state: EquationState): string {
  return `${formatSide(state.left)} = ${formatSide(state.right)}`;
}

export function hasDistribution(nodes: ExprNode[]): boolean {
  return nodes.some((n) => n.kind === 'dist');
}

export function hasLikeTerms(nodes: ExprNode[]): boolean {
  const terms = nodes.filter((n): n is TermNode => n.kind === 'term');
  const varTerms = terms.filter((t) => t.isVar);
  const constTerms = terms.filter((t) => !t.isVar);
  const hasZeroWithOther = terms.length > 1 && terms.some((t) => t.coeff === 0);
  return varTerms.length > 1 || constTerms.length > 1 || hasZeroWithOther;
}

export function getNetLinear(nodes: ExprNode[]): { xCoeff: number; constant: number } {
  let xCoeff = 0;
  let constant = 0;
  for (const node of nodes) {
    if (node.kind === 'dist') {
      xCoeff += node.factor * node.innerX;
      constant += node.factor * node.innerConst;
    } else if (node.isVar) {
      xCoeff += node.coeff;
    } else {
      constant += node.coeff;
    }
  }
  return { xCoeff, constant };
}

function buildSimplifiedSide(xCoeff: number, constant: number): ExprNode[] {
  const nodes: ExprNode[] = [];
  if (xCoeff !== 0) {
    nodes.push({ kind: 'term', coeff: xCoeff, isVar: true });
  }
  if (constant !== 0 || nodes.length === 0) {
    nodes.push({ kind: 'term', coeff: constant, isVar: false });
  }
  return nodes;
}

export function checkSolved(state: EquationState): { solved: boolean; value: number | null } {
  if (
    hasDistribution(state.left) ||
    hasDistribution(state.right) ||
    hasLikeTerms(state.left) ||
    hasLikeTerms(state.right)
  ) {
    return { solved: false, value: null };
  }

  const l = getNetLinear(state.left);
  const r = getNetLinear(state.right);

  if (l.xCoeff === 1 && l.constant === 0 && r.xCoeff === 0) {
    return { solved: true, value: r.constant };
  }
  if (r.xCoeff === 1 && r.constant === 0 && l.xCoeff === 0) {
    return { solved: true, value: l.constant };
  }
  return { solved: false, value: null };
}

export function parseTermInput(raw: string): { valid: boolean; coeff: number; isVar: boolean; display: string } {
  const cleaned = raw.replace(/\s+/g, '').toLowerCase();
  if (!cleaned) {
    return { valid: false, coeff: 0, isVar: false, display: '' };
  }

  if (cleaned.endsWith('x')) {
    const prefix = cleaned.slice(0, -1);
    if (prefix === '' || prefix === '+') {
      return { valid: true, coeff: 1, isVar: true, display: 'x' };
    }
    if (prefix === '-') {
      return { valid: true, coeff: -1, isVar: true, display: '-x' };
    }
    const num = Number(prefix);
    if (!Number.isInteger(num) || num === 0) {
      return { valid: false, coeff: 0, isVar: true, display: '' };
    }
    return {
      valid: true,
      coeff: num,
      isVar: true,
      display: formatVarTerm(num, true),
    };
  }

  const num = Number(cleaned);
  if (!Number.isInteger(num) || num === 0) {
    return { valid: false, coeff: 0, isVar: false, display: '' };
  }
  return { valid: true, coeff: num, isVar: false, display: String(num) };
}

export function getSuggestedTerms(state: EquationState): string[] {
  const varSet = new Set<number>();
  const constSet = new Set<number>();

  const collect = (nodes: ExprNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'dist') {
        varSet.add(Math.abs(node.factor * node.innerX));
        constSet.add(Math.abs(node.factor));
      } else if (node.isVar) {
        if (node.coeff !== 0) {
          varSet.add(Math.abs(node.coeff));
          if (node.coeff < 0 && !hasDistribution(state.left) && !hasDistribution(state.right)) {
            constSet.add(node.coeff);
          }
          constSet.add(Math.abs(node.coeff));
        }
      } else if (node.coeff !== 0) {
        constSet.add(Math.abs(node.coeff));
      }
    }
  };

  collect(state.left);
  collect(state.right);

  const lNet = getNetLinear(state.left);
  const rNet = getNetLinear(state.right);
  if (lNet.xCoeff === -1 || rNet.xCoeff === -1) {
    constSet.add(-1);
  }

  const vars = Array.from(varSet)
    .filter((v) => v !== 0)
    .sort((a, b) => a - b)
    .map((v) => (v === 1 ? 'x' : `${v}x`));

  const consts = Array.from(constSet)
    .filter((c) => c !== 0)
    .sort((a, b) => Math.abs(a) - Math.abs(b) || a - b)
    .map((c) => String(c));

  return [...vars, ...consts].slice(0, 8);
}

export function getAvailableActionLabels(state: EquationState): string[] {
  const labels: string[] = [];
  if (hasDistribution(state.left) || hasDistribution(state.right)) {
    labels.push('Distribute');
  }
  if (
    (!hasDistribution(state.left) && hasLikeTerms(state.left)) ||
    (!hasDistribution(state.right) && hasLikeTerms(state.right))
  ) {
    labels.push('Combine Like Terms');
  }
  labels.push('Add to both sides (+)', 'Subtract from both sides (-)', 'Multiply both sides (×)', 'Divide both sides (÷)');
  return labels;
}

function expandSide(nodes: ExprNode[]): { expanded: ExprNode[]; descriptionParts: string[] } {
  const expanded: ExprNode[] = [];
  const descriptionParts: string[] = [];
  for (const node of nodes) {
    if (node.kind === 'dist') {
      const xCoeff = node.factor * node.innerX;
      const cVal = node.factor * node.innerConst;
      if (xCoeff !== 0) expanded.push({ kind: 'term', coeff: xCoeff, isVar: true });
      if (cVal !== 0) expanded.push({ kind: 'term', coeff: cVal, isVar: false });
      descriptionParts.push(
        `${formatDistNode(node, true)} -> ${formatSide([
          { kind: 'term', coeff: xCoeff, isVar: true },
          { kind: 'term', coeff: cVal, isVar: false },
        ])}`
      );
    } else {
      expanded.push(node);
    }
  }
  return { expanded, descriptionParts };
}

function combineSide(nodes: ExprNode[]): ExprNode[] {
  let xCoeff = 0;
  let constant = 0;
  for (const node of nodes) {
    if (node.kind === 'term') {
      if (node.isVar) xCoeff += node.coeff;
      else constant += node.coeff;
    }
  }
  return buildSimplifiedSide(xCoeff, constant);
}

export function applyStep(
  state: EquationState,
  op: OperationKind,
  termInput = ''
): ApplyStepResult {
  const leftHasDist = hasDistribution(state.left);
  const rightHasDist = hasDistribution(state.right);

  if (op === 'distribute') {
    if (!leftHasDist && !rightHasDist) {
      return {
        valid: false,
        nextState: state,
        operationLabel: 'Distribute',
        bothSidesBadge: null,
        feedbackTitle: 'No parentheses to distribute',
        feedbackMessage:
          'All parentheses have already been expanded. Combine like terms on each side or apply an inverse operation to both sides.',
        solved: false,
        solvedValue: null,
      };
    }

    const leftExp = leftHasDist ? expandSide(state.left) : { expanded: state.left, descriptionParts: [] };
    const rightExp = rightHasDist ? expandSide(state.right) : { expanded: state.right, descriptionParts: [] };
    const nextState: EquationState = {
      left: leftExp.expanded,
      right: rightExp.expanded,
    };
    const parts = [...leftExp.descriptionParts, ...rightExp.descriptionParts];
    const check = checkSolved(nextState);

    return {
      valid: true,
      nextState,
      operationLabel: `Distribute (${parts.join('; ')})`,
      bothSidesBadge: 'DIST',
      feedbackTitle: 'Parentheses distributed',
      feedbackMessage: `Expanded ${parts.join(' and ')}. Next, check if any like terms on the same side can be combined.`,
      solved: check.solved,
      solvedValue: check.value,
    };
  }

  if (op === 'combine') {
    if (leftHasDist || rightHasDist) {
      return {
        valid: false,
        nextState: state,
        operationLabel: 'Combine Like Terms',
        bothSidesBadge: null,
        feedbackTitle: 'Distribute before combining',
        feedbackMessage:
          'Terms inside parentheses are locked by multiplication. Click Distribute first so you can combine like terms cleanly.',
        solved: false,
        solvedValue: null,
      };
    }

    const leftLike = hasLikeTerms(state.left);
    const rightLike = hasLikeTerms(state.right);
    if (!leftLike && !rightLike) {
      return {
        valid: false,
        nextState: state,
        operationLabel: 'Combine Like Terms',
        bothSidesBadge: null,
        feedbackTitle: 'Each side is already simplified',
        feedbackMessage:
          'There are no like terms on the same side to combine. Choose an inverse operation (+, -, ×, or ÷) to apply to both sides.',
        solved: false,
        solvedValue: null,
      };
    }

    const nextState: EquationState = {
      left: leftLike ? combineSide(state.left) : state.left,
      right: rightLike ? combineSide(state.right) : state.right,
    };
    const check = checkSolved(nextState);

    return {
      valid: true,
      nextState,
      operationLabel: 'Combine like terms',
      bothSidesBadge: 'SIMP',
      feedbackTitle: 'Like terms combined',
      feedbackMessage: check.solved
        ? `Great! The equation simplifies directly to ${formatEquation(nextState)}.`
        : `Simplified to ${formatEquation(nextState)}. Ready for inverse operations on both sides.`,
      solved: check.solved,
      solvedValue: check.value,
    };
  }

  // Inverse operations (+, -, ×, ÷)
  if (leftHasDist || rightHasDist) {
    return {
      valid: false,
      nextState: state,
      operationLabel: op,
      bothSidesBadge: null,
      feedbackTitle: 'Expand parentheses first',
      feedbackMessage:
        'Before moving terms across the equals sign, use Distribute to expand the parentheses.',
      solved: false,
      solvedValue: null,
    };
  }

  if (hasLikeTerms(state.left) || hasLikeTerms(state.right)) {
    return {
      valid: false,
      nextState: state,
      operationLabel: op,
      bothSidesBadge: null,
      feedbackTitle: 'Combine like terms first',
      feedbackMessage:
        'Combine like terms on the same side before applying an inverse operation to both sides.',
      solved: false,
      solvedValue: null,
    };
  }

  const parsed = parseTermInput(termInput);
  if (!parsed.valid) {
    return {
      valid: false,
      nextState: state,
      operationLabel: op,
      bothSidesBadge: null,
      feedbackTitle: 'Select or enter a valid term',
      feedbackMessage:
        'Choose a non-zero number (e.g., 7, -3) or variable term (e.g., 2x, x) to apply to both sides.',
      solved: false,
      solvedValue: null,
    };
  }

  const l = getNetLinear(state.left);
  const r = getNetLinear(state.right);

  if (op === 'add' || op === 'subtract') {
    const sign = op === 'add' ? 1 : -1;
    const opSymbol = op === 'add' ? '+' : '-';
    const deltaX = parsed.isVar ? sign * parsed.coeff : 0;
    const deltaC = parsed.isVar ? 0 : sign * parsed.coeff;

    const newL = { xCoeff: l.xCoeff + deltaX, constant: l.constant + deltaC };
    const newR = { xCoeff: r.xCoeff + deltaX, constant: r.constant + deltaC };
    const previewEq = formatEquation({
      left: buildSimplifiedSide(newL.xCoeff, newL.constant),
      right: buildSimplifiedSide(newR.xCoeff, newR.constant),
    });

    if (parsed.isVar) {
      // Moving variable term
      if (l.xCoeff === 0 || r.xCoeff === 0) {
        return {
          valid: false,
          nextState: state,
          operationLabel: `${opSymbol} ${parsed.display}`,
          bothSidesBadge: null,
          feedbackTitle: 'Variable is already on one side',
          feedbackMessage: `Applying ${opSymbol} ${parsed.display} gives ${previewEq}. Keep the x-term on its current side and undo the constant or coefficient instead.`,
          solved: false,
          solvedValue: null,
        };
      }

      const cancelsLeft = newL.xCoeff === 0;
      const cancelsRight = newR.xCoeff === 0;

      if (!cancelsLeft && !cancelsRight) {
        const sameSignHint =
          (sign > 0 && parsed.coeff > 0 && (l.xCoeff > 0 || r.xCoeff > 0)) ||
          (sign < 0 && parsed.coeff > 0 && (l.xCoeff < 0 || r.xCoeff < 0));
        return {
          valid: false,
          nextState: state,
          operationLabel: `${opSymbol} ${parsed.display}`,
          bothSidesBadge: null,
          feedbackTitle: 'Variable term not eliminated',
          feedbackMessage: sameSignHint
            ? `That gives ${previewEq}, which doesn't cancel an x-term. Check the sign and use the opposite operation!`
            : `Applying ${opSymbol} ${parsed.display} to both sides gives ${previewEq}, which leaves x on both sides. Target ${formatVarTerm(Math.abs(r.xCoeff), true)} or ${formatVarTerm(Math.abs(l.xCoeff), true)}.`,
          solved: false,
          solvedValue: null,
        };
      }

      // Avoid leaving 0 = mx + b when the other move gives ax = b directly
      if (cancelsLeft && newL.constant === 0 && newR.constant !== 0) {
        return {
          valid: false,
          nextState: state,
          operationLabel: `${opSymbol} ${parsed.display}`,
          bothSidesBadge: null,
          feedbackTitle: 'Keep terms separated',
          feedbackMessage: `That creates ${previewEq}, putting everything on the right side. Undo the ${formatVarTerm(r.xCoeff, true)} on the right side instead so x stays isolated on the left.`,
          solved: false,
          solvedValue: null,
        };
      }
      if (cancelsRight && newR.constant === 0 && newL.constant !== 0) {
        return {
          valid: false,
          nextState: state,
          operationLabel: `${opSymbol} ${parsed.display}`,
          bothSidesBadge: null,
          feedbackTitle: 'Keep terms separated',
          feedbackMessage: `That creates ${previewEq}, putting everything on the left side. Undo the ${formatVarTerm(l.xCoeff, true)} on the left side instead so x stays isolated on the right.`,
          solved: false,
          solvedValue: null,
        };
      }

      const nextState: EquationState = {
        left: buildSimplifiedSide(newL.xCoeff, newL.constant),
        right: buildSimplifiedSide(newR.xCoeff, newR.constant),
      };
      const check = checkSolved(nextState);
      const actionBadge = `${opSymbol} ${parsed.display}`;
      return {
        valid: true,
        nextState,
        operationLabel: `${op === 'add' ? 'Add' : 'Subtract'} ${parsed.display} ${op === 'add' ? 'to' : 'from'} both sides`,
        bothSidesBadge: actionBadge,
        feedbackTitle: 'Balanced step applied',
        feedbackMessage: check.solved
          ? `Nice! x is isolated: ${formatEquation(nextState)}.`
          : `Both sides updated cleanly to ${formatEquation(nextState)}.`,
        solved: check.solved,
        solvedValue: check.value,
      };
    } else {
      // Moving constant term
      const cancelsLeftConst = l.constant !== 0 && newL.constant === 0;
      const cancelsRightConst = r.constant !== 0 && newR.constant === 0;

      if (!cancelsLeftConst && !cancelsRightConst) {
        return {
          valid: false,
          nextState: state,
          operationLabel: `${opSymbol} ${parsed.display}`,
          bothSidesBadge: null,
          feedbackTitle: 'Constant term not cancelled',
          feedbackMessage: `Applying ${opSymbol} ${parsed.display} gives ${previewEq}, which doesn't cancel a constant term. Use the inverse of the constant attached to an x-term.`,
          solved: false,
          solvedValue: null,
        };
      }

      // Check if we're moving the lone constant onto the variable side to create 0!
      if (cancelsLeftConst && newL.xCoeff === 0 && newR.xCoeff !== 0) {
        return {
          valid: false,
          nextState: state,
          operationLabel: `${opSymbol} ${parsed.display}`,
          bothSidesBadge: null,
          feedbackTitle: 'Avoid putting all terms on one side',
          feedbackMessage: `That yields ${previewEq}, leaving 0 on the left. Instead, undo the constant on the same side as x (${formatConstTerm(r.constant, true)}).`,
          solved: false,
          solvedValue: null,
        };
      }
      if (cancelsRightConst && newR.xCoeff === 0 && newL.xCoeff !== 0) {
        return {
          valid: false,
          nextState: state,
          operationLabel: `${opSymbol} ${parsed.display}`,
          bothSidesBadge: null,
          feedbackTitle: 'Avoid putting all terms on one side',
          feedbackMessage: `That yields ${previewEq}, leaving 0 on the right. Instead, undo the constant on the same side as x (${formatConstTerm(l.constant, true)}).`,
          solved: false,
          solvedValue: null,
        };
      }

      const nextState: EquationState = {
        left: buildSimplifiedSide(newL.xCoeff, newL.constant),
        right: buildSimplifiedSide(newR.xCoeff, newR.constant),
      };
      const check = checkSolved(nextState);
      const actionBadge = `${opSymbol} ${parsed.display}`;
      return {
        valid: true,
        nextState,
        operationLabel: `${op === 'add' ? 'Add' : 'Subtract'} ${parsed.display} ${op === 'add' ? 'to' : 'from'} both sides`,
        bothSidesBadge: actionBadge,
        feedbackTitle: 'Constant isolated',
        feedbackMessage: check.solved
          ? `Balanced! You reached ${formatEquation(nextState)}.`
          : `Constant cancelled cleanly: ${formatEquation(nextState)}.`,
        solved: check.solved,
        solvedValue: check.value,
      };
    }
  }

  // Multiply or Divide
  if (parsed.isVar) {
    return {
      valid: false,
      nextState: state,
      operationLabel: op,
      bothSidesBadge: null,
      feedbackTitle: 'Use a constant factor or divisor',
      feedbackMessage:
        'To isolate x from a coefficient like 4x, multiply or divide both sides by a number (not x).',
      solved: false,
      solvedValue: null,
    };
  }

  const factor = parsed.coeff;

  if (l.xCoeff !== 0 && r.xCoeff !== 0) {
    return {
      valid: false,
      nextState: state,
      operationLabel: op,
      bothSidesBadge: null,
      feedbackTitle: 'Collect variable terms first',
      feedbackMessage:
        'Variables are still on both sides of the equation. Use + or - to get all x-terms on one side before multiplying or dividing.',
      solved: false,
      solvedValue: null,
    };
  }

  const varOnLeft = l.xCoeff !== 0;
  const varCoeff = varOnLeft ? l.xCoeff : r.xCoeff;
  const varSideConst = varOnLeft ? l.constant : r.constant;
  const otherSideConst = varOnLeft ? r.constant : l.constant;

  if (varSideConst !== 0) {
    return {
      valid: false,
      nextState: state,
      operationLabel: op,
      bothSidesBadge: null,
      feedbackTitle: 'Undo addition/subtraction first',
      feedbackMessage: `The variable term ${formatVarTerm(varCoeff, true)} still has ${formatConstTerm(varSideConst, true)} attached on the same side. Undo that constant with + or - before using ${op === 'multiply' ? 'multiplication' : 'division'}.`,
      solved: false,
      solvedValue: null,
    };
  }

  if (op === 'multiply') {
    if (varCoeff === -1 && factor === -1) {
      const nextState: EquationState = varOnLeft
        ? { left: buildSimplifiedSide(1, 0), right: buildSimplifiedSide(0, -otherSideConst) }
        : { left: buildSimplifiedSide(0, -otherSideConst), right: buildSimplifiedSide(1, 0) };
      const check = checkSolved(nextState);
      return {
        valid: true,
        nextState,
        operationLabel: 'Multiply both sides by -1',
        bothSidesBadge: '× (-1)',
        feedbackTitle: 'Sign flipped cleanly',
        feedbackMessage: `Solved! ${formatEquation(nextState)}.`,
        solved: check.solved,
        solvedValue: check.value,
      };
    }

    return {
      valid: false,
      nextState: state,
      operationLabel: `× ${factor}`,
      bothSidesBadge: null,
      feedbackTitle: 'Use division to undo multiplication',
      feedbackMessage: `In ${formatEquation(state)}, x is multiplied by ${varCoeff}. Use the inverse operation: divide both sides by ${varCoeff}.`,
      solved: false,
      solvedValue: null,
    };
  }

  // Division
  if (factor === varCoeff || (varCoeff < 0 && factor === Math.abs(varCoeff))) {
    const newVarCoeff = varCoeff / factor;
    const newOther = otherSideConst / factor;
    if (!Number.isInteger(newOther)) {
      return {
        valid: false,
        nextState: state,
        operationLabel: `÷ ${factor}`,
        bothSidesBadge: null,
        feedbackTitle: 'Unexpected non-integer division',
        feedbackMessage: 'Check your previous steps or try another divisor.',
        solved: false,
        solvedValue: null,
      };
    }
    const nextState: EquationState = varOnLeft
      ? { left: buildSimplifiedSide(newVarCoeff, 0), right: buildSimplifiedSide(0, newOther) }
      : { left: buildSimplifiedSide(0, newOther), right: buildSimplifiedSide(newVarCoeff, 0) };
    const check = checkSolved(nextState);
    return {
      valid: true,
      nextState,
      operationLabel: `Divide both sides by ${factor}`,
      bothSidesBadge: `÷ ${factor < 0 ? `(${factor})` : factor}`,
      feedbackTitle: check.solved ? 'Equation solved!' : 'Coefficient reduced',
      feedbackMessage: check.solved
        ? `Both sides divided by ${factor}: ${formatEquation(nextState)}.`
        : `Dividing by ${factor} gives ${formatEquation(nextState)}. Now multiply or divide by -1 to make x positive.`,
      solved: check.solved,
      solvedValue: check.value,
    };
  }

  if (factor === -varCoeff) {
    return {
      valid: false,
      nextState: state,
      operationLabel: `÷ ${factor}`,
      bothSidesBadge: null,
      feedbackTitle: 'Watch the negative sign',
      feedbackMessage: `Dividing by ${factor} leaves -x instead of x. Divide both sides by ${varCoeff} to isolate positive x.`,
      solved: false,
      solvedValue: null,
    };
  }

  return {
    valid: false,
    nextState: state,
    operationLabel: `÷ ${factor}`,
    bothSidesBadge: null,
    feedbackTitle: 'Divisor does not match coefficient',
    feedbackMessage: `The coefficient of x is ${varCoeff}. Divide both sides by ${varCoeff} to isolate x.`,
    solved: false,
    solvedValue: null,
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

export function createSignatureProblem(): GeneratedProblem {
  return {
    id: 'sig-areib3-1',
    difficulty: 'standard',
    initialState: {
      left: [
        { kind: 'dist', factor: 3, innerX: 2, innerConst: -4 },
        { kind: 'term', coeff: 5, isVar: false },
      ],
      right: [
        { kind: 'term', coeff: 2, isVar: true },
        { kind: 'term', coeff: 9, isVar: false },
      ],
    },
    solution: 4,
    standardCode: 'CA CCSS A-REI.B.3',
    skillsTested: ['Distribution', 'Combine Like Terms', 'Variables Both Sides'],
  };
}

export function generateEquation(difficulty: DifficultyLevel, previousEqStr?: string): GeneratedProblem {
  for (let attempt = 0; attempt < 30; attempt++) {
    const sol = pickNonZero(-7, 8, [0]);
    let left: ExprNode[] = [];
    let right: ExprNode[] = [];
    let skillsTested: string[] = [];

    if (difficulty === 'warmup') {
      const mode = randInt(0, 1);
      if (mode === 0) {
        // a*x + b + c = d*x + e
        const a = pickNonZero(2, 6);
        const d = pickNonZero(1, 5, [a]);
        const b = pickNonZero(-8, 8);
        const c = pickNonZero(-6, 6, [-b]);
        const e = a * sol + b + c - d * sol;
        if (e === 0 || Math.abs(e) > 25) continue;
        left = [
          { kind: 'term', coeff: a, isVar: true },
          { kind: 'term', coeff: b, isVar: false },
          { kind: 'term', coeff: c, isVar: false },
        ];
        right = [
          { kind: 'term', coeff: d, isVar: true },
          { kind: 'term', coeff: e, isVar: false },
        ];
        skillsTested = ['Combine Like Terms', 'Variables Both Sides'];
      } else {
        // f(gx + h) = dx + e
        const f = pickNonZero(2, 4);
        const g = pickNonZero(1, 3);
        const h = pickNonZero(-5, 5);
        const d = pickNonZero(1, 5, [f * g]);
        const e = f * (g * sol + h) - d * sol;
        if (e === 0 || Math.abs(e) > 25) continue;
        left = [{ kind: 'dist', factor: f, innerX: g, innerConst: h }];
        right = [
          { kind: 'term', coeff: d, isVar: true },
          { kind: 'term', coeff: e, isVar: false },
        ];
        skillsTested = ['Distribution', 'Variables Both Sides'];
      }
    } else if (difficulty === 'standard') {
      const mode = randInt(0, 2);
      if (mode === 0) {
        // f(gx + h) + d = mx + n (like 3(2x - 4) + 5 = 2x + 9)
        const f = pickNonZero(2, 5);
        const g = pickNonZero(1, 3);
        const h = pickNonZero(-5, 5);
        const d = pickNonZero(-9, 9, [-(f * h)]);
        const m = pickNonZero(1, 5, [f * g]);
        const n = f * (g * sol + h) + d - m * sol;
        if (n === 0 || Math.abs(n) > 28) continue;
        left = [
          { kind: 'dist', factor: f, innerX: g, innerConst: h },
          { kind: 'term', coeff: d, isVar: false },
        ];
        right = [
          { kind: 'term', coeff: m, isVar: true },
          { kind: 'term', coeff: n, isVar: false },
        ];
        skillsTested = ['Distribution', 'Combine Like Terms', 'Variables Both Sides'];
      } else if (mode === 1) {
        // mx + n = f(gx + h) + d (distribution on right)
        const f = pickNonZero(2, 4);
        const g = pickNonZero(1, 3);
        const h = pickNonZero(-5, 5);
        const d = pickNonZero(-9, 9, [-(f * h)]);
        const m = pickNonZero(1, 6, [f * g]);
        const n = f * (g * sol + h) + d - m * sol;
        if (n === 0 || Math.abs(n) > 28) continue;
        left = [
          { kind: 'term', coeff: m, isVar: true },
          { kind: 'term', coeff: n, isVar: false },
        ];
        right = [
          { kind: 'dist', factor: f, innerX: g, innerConst: h },
          { kind: 'term', coeff: d, isVar: false },
        ];
        skillsTested = ['Distribution', 'Combine Like Terms', 'Variables Both Sides'];
      } else {
        // f(gx + h) + kx = mx + n (combining x terms after distribution)
        const f = pickNonZero(2, 4);
        const g = pickNonZero(1, 3);
        const h = pickNonZero(-5, 5);
        const k = pickNonZero(-3, 4, [-(f * g)]);
        const m = pickNonZero(1, 5, [f * g + k]);
        const n = f * (g * sol + h) + k * sol - m * sol;
        if (n === 0 || Math.abs(n) > 28) continue;
        left = [
          { kind: 'dist', factor: f, innerX: g, innerConst: h },
          { kind: 'term', coeff: k, isVar: true },
        ];
        right = [
          { kind: 'term', coeff: m, isVar: true },
          { kind: 'term', coeff: n, isVar: false },
        ];
        skillsTested = ['Distribution', 'Combine Like Terms', 'Variables Both Sides'];
      }
    } else {
      // Master: negative factors or distribution on both sides
      const mode = randInt(0, 1);
      if (mode === 0) {
        // -f(gx + h) + kx = mx + n
        const f = -pickNonZero(2, 4);
        const g = pickNonZero(1, 3);
        const h = pickNonZero(-5, 5);
        const k = pickNonZero(2, 7, [-(f * g)]);
        const m = pickNonZero(-4, 5, [0, f * g + k]);
        const n = f * (g * sol + h) + k * sol - m * sol;
        if (n === 0 || Math.abs(n) > 30) continue;
        left = [
          { kind: 'dist', factor: f, innerX: g, innerConst: h },
          { kind: 'term', coeff: k, isVar: true },
        ];
        right = [
          { kind: 'term', coeff: m, isVar: true },
          { kind: 'term', coeff: n, isVar: false },
        ];
        skillsTested = ['Negative Distribution', 'Combine Like Terms', 'Variables Both Sides'];
      } else {
        // f1(g1*x + h1) + d = f2(g2*x + h2) + n (dist on both sides!)
        const f1 = pickNonZero(2, 4);
        const g1 = pickNonZero(1, 3);
        const h1 = pickNonZero(-4, 4);
        const d = pickNonZero(-6, 6, [-(f1 * h1)]);
        const f2 = pickNonZero(-3, 4, [0, 1, -1]);
        const g2 = pickNonZero(1, 3);
        if (f1 * g1 === f2 * g2) continue;
        const h2 = pickNonZero(-4, 4);
        const n = f1 * (g1 * sol + h1) + d - f2 * (g2 * sol + h2);
        if (n === 0 || Math.abs(n) > 25) continue;
        left = [
          { kind: 'dist', factor: f1, innerX: g1, innerConst: h1 },
          { kind: 'term', coeff: d, isVar: false },
        ];
        right = [
          { kind: 'dist', factor: f2, innerX: g2, innerConst: h2 },
          { kind: 'term', coeff: n, isVar: false },
        ];
        skillsTested = ['Dual Distribution', 'Combine Like Terms', 'Variables Both Sides'];
      }
    }

    const eqStr = formatEquation({ left, right });
    if (previousEqStr && eqStr === previousEqStr) continue;

    return {
      id: `eq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      difficulty,
      initialState: { left, right },
      solution: sol,
      standardCode: 'CA CCSS A-REI.B.3',
      skillsTested,
    };
  }

  return createSignatureProblem();
}
