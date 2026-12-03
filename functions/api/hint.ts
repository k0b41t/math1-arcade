import { GoogleGenAI, ThinkingLevel } from '@google/genai';

interface CoordinateInput {
  x?: number;
  y?: number;
  label?: string;
}

interface HintRequestBody {
  game?: string;
  gameType?: string;
  difficulty?: string;
  originalEquation?: string;
  currentEquation?: string;
  stepsTaken?: string[];
  lastError?: string | null;
  availableActions?: string[];
  targetCoordinates?: CoordinateInput[];
  hazardCoordinates?: CoordinateInput[];
  currentM?: string;
  currentB?: number | string;
  equation1?: string;
  equation2?: string;
  currentWork?: string;
}

export interface FunctionContext {
  request: Request;
  env?: {
    GEMINI_API_KEY?: string;
    [key: string]: unknown;
  };
}

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function resolveApiKey(context?: FunctionContext): string | undefined {
  const g = globalThis as Record<string, unknown>;
  const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> })?.env;
  const procEnv =
    (g.process as { env?: Record<string, unknown> } | undefined)?.env ??
    (typeof process !== 'undefined' ? process.env : undefined);

  const candidates: unknown[] = [
    context?.env?.GEMINI_API_KEY,
    g?.GEMINI_API_KEY,
    procEnv?.GEMINI_API_KEY,
    metaEnv?.GEMINI_API_KEY,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const trimmed = candidate.trim();
      if (trimmed && trimmed !== 'MY_GEMINI_API_KEY') {
        return trimmed;
      }
    }
  }
  return undefined;
}

async function generateHintWithRetry(ai: GoogleGenAI, prompt: string, systemInstruction: string): Promise<string> {
  const maxAttempts = 2;
  let lastErr: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });
      return response.text?.trim() || '';
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
      }
    }
  }
  throw lastErr;
}

export async function onRequestPost(context: FunctionContext): Promise<Response> {
  let body: HintRequestBody = {};
  try {
    body = (await context.request.json()) as HintRequestBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const gameId = body.game || body.gameType;
  const gameType =
    gameId === 'Slope Sniper'
      ? 'Slope Sniper'
      : gameId === 'Intersection Point'
        ? 'Intersection Point'
        : 'Equation Breaker';
  const lastError = typeof body.lastError === 'string' ? body.lastError.trim() : '';

  let systemInstruction = '';
  let promptLines: string[] = [];

  if (gameType === 'Intersection Point') {
    const equation1 = typeof body.equation1 === 'string' ? body.equation1.trim() : '';
    const equation2 = typeof body.equation2 === 'string' ? body.equation2.trim() : '';
    const currentWork = typeof body.currentWork === 'string' ? body.currentWork.trim() : '';

    if (!equation1 || !equation2 || equation1.length > 120 || equation2.length > 120) {
      return jsonResponse({ error: 'Both system equations are required.' }, 400);
    }

    systemInstruction = [
      'You are the ship\'s tactical AI co-pilot aboard an orbital defense cruiser in the Math 1 game "Orbital Triangulation Defense" (CA CCSS A-REI.C.6).',
      'The commander is locking two laser equations onto an enemy drone or classifying parallel/overlapping beam anomalies.',
      'Rules:',
      '1. NEVER reveal the target coordinates (x, y) and NEVER directly state "No Solution" or "Infinite Solutions" as the final answer.',
      '2. Give ONE concise tactical algebraic clue tailored to the active mode and current telemetry:',
      '   - Cadet mode: help calibrate Cannon 2\'s y-intercept b or slope m (rise/run) so its beam crosses Cannon 1 right on the pulsing drone.',
      '   - Tactical mode: suggest substituting Eq. 1 (y = mx + b) into Eq. 2 or picking an elimination multiplier to cancel a variable.',
      '   - Commander mode: suggest a specific integer multiplier for Eq. 1 or Eq. 2 to make x or y coefficients opposites, or suggest checking whether both variables cancel out.',
      '3. Keep your transmission to 1 or 2 crisp sentences (under 45 words). Plain text only (no LaTeX dollar signs or markdown).',
    ].join('\n');

    promptLines = [
      `Tactical mode: ${typeof body.difficulty === 'string' ? body.difficulty : 'tactical'}`,
      `Laser Cannon 1 (Eq. 1): ${equation1}`,
      `Laser Cannon 2 (Eq. 2): ${equation2}`,
      currentWork ? `Telemetry / current work: ${currentWork}` : 'Telemetry / current work: Systems standing by',
      lastError ? `Recent shield impact diagnostic: ${lastError}` : '',
      'Transmit one concise algebraic clue to guide the next move without revealing the target coordinates.',
    ].filter(Boolean);
  } else if (gameType === 'Slope Sniper') {
    const rawTargets = Array.isArray(body.targetCoordinates) ? body.targetCoordinates : [];
    const targets = rawTargets
      .filter((pt): pt is { x: number; y: number; label?: string } =>
        typeof pt?.x === 'number' && typeof pt?.y === 'number'
      )
      .slice(0, 5);

    if (targets.length < 2) {
      return jsonResponse({ error: 'At least two valid target coordinates are required.' }, 400);
    }

    const rawHazards = Array.isArray(body.hazardCoordinates) ? body.hazardCoordinates : [];
    const hazards = rawHazards
      .filter((pt): pt is { x: number; y: number } =>
        typeof pt?.x === 'number' && typeof pt?.y === 'number'
      )
      .slice(0, 4);

    const currentM = typeof body.currentM === 'string' ? body.currentM.trim() : String(body.currentM ?? '');
    const currentB =
      typeof body.currentB === 'number' || typeof body.currentB === 'string'
        ? String(body.currentB).trim()
        : '';

    systemInstruction = [
      'You are an encouraging California Common Core High School Math 1 (standards F-IF.B.4 and F-LE.A.2) tutor inside the game "Slope Sniper".',
      'The player is trying to aim a line y = mx + b through target coordinates on a -10 to 10 grid while avoiding red hazards.',
      'Rules:',
      '1. NEVER reveal BOTH the final slope m and final y-intercept b as a completed answer (do not write the full answer equation "y = mx + b").',
      '2. Check the player\'s current m and b against the target coordinates: if their slope m is wrong, guide them to calculate rise/run = (y2 - y1) / (x2 - x1) using two of the target points (show the subtraction setup without solving both m and b for them). If their slope m already matches the line through the targets, tell them their slope is right and guide them to substitute one target point (x, y) into y = mx + b to find b.',
      '3. Keep your hint to 1 or 2 short sentences (under 45 words total). Use plain text (no LaTeX dollar signs or markdown headers).',
    ].join('\n');

    const targetList = targets
      .map((t) => `${t.label ? `${t.label}: ` : ''}(${t.x}, ${t.y})`)
      .join(', ');
    const hazardList = hazards.map((h) => `(${h.x}, ${h.y})`).join(', ');

    promptLines = [
      `Difficulty: ${typeof body.difficulty === 'string' ? body.difficulty : 'standard'}`,
      `Target coordinates: ${targetList}`,
      hazardList ? `Hazard coordinates to avoid: ${hazardList}` : '',
      `Player's current settings: m = ${currentM || 'unset'}, b = ${currentB || 'unset'}`,
      lastError ? `Recent miss feedback: ${lastError}` : '',
      'Give a concise next-step hint to help the student adjust m or b without giving away the complete answer.',
    ].filter(Boolean);
  } else {
    const originalEquation = typeof body.originalEquation === 'string' ? body.originalEquation.trim() : '';
    const currentEquation = typeof body.currentEquation === 'string' ? body.currentEquation.trim() : '';
    const stepsTaken = Array.isArray(body.stepsTaken)
      ? body.stepsTaken.filter((s): s is string => typeof s === 'string').slice(-12)
      : [];
    const availableActions = Array.isArray(body.availableActions)
      ? body.availableActions.filter((s): s is string => typeof s === 'string').slice(0, 10)
      : [];

    if (!currentEquation || currentEquation.length > 160) {
      return jsonResponse({ error: 'A valid current equation is required.' }, 400);
    }

    systemInstruction = [
      'You are an encouraging California Common Core High School Math 1 (standard A-REI.B.3) algebra tutor inside the game "Equation Breaker".',
      'Your job is to give a concise, crystal-clear hint for ONLY the single next logical algebraic step on the current equation.',
      'Rules:',
      '1. NEVER reveal the final answer (never state "x = <number>") and NEVER solve past the immediate next step.',
      '2. Follow standard Math 1 solving strategy: first distribute any parentheses, then combine like terms on each side, then collect variable terms onto one side and constants onto the other using inverse operations (+ or -), and finally divide/multiply both sides by the coefficient of x.',
      '3. Be concrete about the operation and term to use next (for example: "Start by distributing 3 to both terms inside (2x - 4)." or "Add 7 to both sides to undo the - 7 next to 6x.").',
      '4. Keep your hint to 1 or 2 short sentences (under 45 words total). Use plain text (no LaTeX dollar signs or markdown headers).',
    ].join('\n');

    promptLines = [
      `Original equation: ${originalEquation || currentEquation}`,
      `Current equation: ${currentEquation}`,
      stepsTaken.length > 0 ? `Steps completed so far: ${stepsTaken.join(' -> ')}` : 'Steps completed so far: None yet',
      lastError ? `Student's recent mistake: ${lastError}` : '',
      availableActions.length > 0
        ? `Available game moves right now: ${availableActions.join(', ')}`
        : '',
      'Give the student a helpful hint for their single next algebraic move without giving away the final value of x.',
    ].filter(Boolean);
  }

  const apiKey = resolveApiKey(context);
  if (!apiKey) {
    return jsonResponse(
      { error: 'Gemini API key is not configured. Please check the Secrets panel in AI Studio.' },
      503
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  try {
    const hintText = await generateHintWithRetry(ai, promptLines.join('\n'), systemInstruction);
    if (!hintText) {
      return jsonResponse(
        { error: 'Received an empty hint from the tutor model. Please try again.' },
        502
      );
    }
    return jsonResponse({ hint: hintText }, 200);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const statusCode =
      message.includes('403') || message.includes('PERMISSION_DENIED')
        ? 403
        : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : message.includes('503') || message.includes('UNAVAILABLE')
            ? 503
            : message.includes('400') || message.includes('API_KEY_INVALID')
              ? 400
              : 500;

    return jsonResponse(
      {
        error:
          statusCode === 429
            ? 'Hint rate limit reached. Wait a moment and try again.'
            : statusCode === 503
              ? 'The Gemini tutor is experiencing temporary high demand. Please click Hint again in a moment.'
              : statusCode === 403 || statusCode === 400
                ? 'Invalid or missing Gemini API key. Check your Settings > Secrets panel.'
                : 'Unable to fetch hint right now. Please try again.',
      },
      statusCode
    );
  }
}

export async function POST(
  request: Request,
  context?: Omit<FunctionContext, 'request'> & { request?: Request; [key: string]: unknown }
): Promise<Response> {
  return onRequestPost({
    ...(context ?? {}),
    request,
  });
}
