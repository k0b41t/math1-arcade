import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

interface HintRequestBody {
  originalEquation?: string;
  currentEquation?: string;
  stepsTaken?: string[];
  lastError?: string | null;
  availableActions?: string[];
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateHintWithRetry(ai: GoogleGenAI, prompt: string, systemInstruction: string) {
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/hint', async (req, res) => {
    const body = (req.body ?? {}) as HintRequestBody;
    const originalEquation = typeof body.originalEquation === 'string' ? body.originalEquation.trim() : '';
    const currentEquation = typeof body.currentEquation === 'string' ? body.currentEquation.trim() : '';
    const stepsTaken = Array.isArray(body.stepsTaken)
      ? body.stepsTaken.filter((s): s is string => typeof s === 'string').slice(-12)
      : [];
    const lastError = typeof body.lastError === 'string' ? body.lastError.trim() : '';
    const availableActions = Array.isArray(body.availableActions)
      ? body.availableActions.filter((s): s is string => typeof s === 'string').slice(0, 10)
      : [];

    if (!currentEquation || currentEquation.length > 160) {
      res.status(400).json({ error: 'A valid current equation is required.' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check the Secrets panel in AI Studio.',
      });
      return;
    }

    const systemInstruction = [
      'You are an encouraging California Common Core High School Math 1 (standard A-REI.B.3) algebra tutor inside the game "Equation Breaker".',
      'Your job is to give a concise, crystal-clear hint for ONLY the single next logical algebraic step on the current equation.',
      'Rules:',
      '1. NEVER reveal the final answer (never state "x = <number>") and NEVER solve past the immediate next step.',
      '2. Follow standard Math 1 solving strategy: first distribute any parentheses, then combine like terms on each side, then collect variable terms onto one side and constants onto the other using inverse operations (+ or -), and finally divide/multiply both sides by the coefficient of x.',
      '3. Be concrete about the operation and term to use next (for example: "Start by distributing 3 to both terms inside (2x - 4)." or "Add 7 to both sides to undo the - 7 next to 6x.").',
      '4. Keep your hint to 1 or 2 short sentences (under 45 words total). Use plain text (no LaTeX dollar signs or markdown headers).',
    ].join('\n');

    const promptLines = [
      `Original equation: ${originalEquation || currentEquation}`,
      `Current equation: ${currentEquation}`,
      stepsTaken.length > 0 ? `Steps completed so far: ${stepsTaken.join(' -> ')}` : 'Steps completed so far: None yet',
      lastError ? `Student's recent mistake: ${lastError}` : '',
      availableActions.length > 0
        ? `Available game moves right now: ${availableActions.join(', ')}`
        : '',
      'Give the student a helpful hint for their single next algebraic move without giving away the final value of x.',
    ].filter(Boolean);

    try {
      const hintText = await generateHintWithRetry(ai, promptLines.join('\n'), systemInstruction);
      if (!hintText) {
        res.status(502).json({ error: 'Received an empty hint from the tutor model. Please try again.' });
        return;
      }
      res.json({ hint: hintText });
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

      res.status(statusCode).json({
        error:
          statusCode === 429
            ? 'Hint rate limit reached. Wait a moment and try again.'
            : statusCode === 503
              ? 'The Gemini tutor is experiencing temporary high demand. Please click Hint again in a moment.'
              : statusCode === 403 || statusCode === 400
                ? 'Invalid or missing Gemini API key. Check your Settings > Secrets panel.'
                : 'Unable to fetch hint right now. Please try again.',
      });
    }
  });

  const isCompiledServer = path.basename(__dirname) === 'dist-server';
  let useStaticDist = process.env.NODE_ENV === 'production' || isCompiledServer;

  if (!useStaticDist) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch {
      useStaticDist = true;
    }
  }

  if (useStaticDist) {
    const distCandidates = [
      path.resolve(__dirname, 'dist'),
      path.resolve(__dirname, '..', 'dist'),
      path.resolve(process.cwd(), 'dist'),
    ];
    const distDir =
      distCandidates.find((candidate) => fs.existsSync(path.join(candidate, 'index.html'))) ??
      path.resolve(process.cwd(), 'dist');

    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Math 1 Arcade server listening on http://localhost:${PORT}`);
  });
}

startServer();
