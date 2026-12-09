import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { buildSantaSystemInstruction } from './src/utils/santaInstructions.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface IncomingMessage {
  role: 'user' | 'model';
  text: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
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

async function generateSantaReplyWithRetry(
  ai: GoogleGenAI,
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  systemInstruction: string,
  attempt = 0,
): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    const reply = response.text?.trim();
    if (!reply) {
      throw new Error('Empty response received from the workshop post office.');
    }
    return reply;
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    const isTransient = status === 429 || (typeof status === 'number' && status >= 500);
    if (isTransient && attempt < 2) {
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return generateSantaReplyWithRetry(ai, contents, systemInstruction, attempt + 1);
    }
    throw err;
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.post('/api/santa/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'The North Pole telegraph key is not configured yet. Please check Secrets settings.',
      });
      return;
    }

    const body = req.body as { messages?: unknown; familyDossier?: unknown };
    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Please write a message to send to Santa first!' });
      return;
    }

    const sanitized: IncomingMessage[] = [];
    for (const item of body.messages) {
      if (
        item &&
        typeof item === 'object' &&
        'role' in item &&
        'text' in item &&
        (item.role === 'user' || item.role === 'model') &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0
      ) {
        sanitized.push({
          role: item.role,
          text: item.text.trim().slice(0, 2000),
        });
      }
    }

    if (sanitized.length === 0 || sanitized[sanitized.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Your letter needs a message from you at the end!' });
      return;
    }

    const familyDossier =
      typeof body.familyDossier === 'string' ? body.familyDossier.slice(0, 8000) : undefined;
    const systemInstruction = buildSantaSystemInstruction(familyDossier);

    // Ensure conversation begins with a user turn for multi-turn consistency
    const firstUserIdx = sanitized.findIndex((m) => m.role === 'user');
    const trimmedHistory = sanitized.slice(firstUserIdx);

    const contents = trimmedHistory.map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

    try {
      const reply = await generateSantaReplyWithRetry(ai, contents, systemInstruction);
      res.json({ reply });
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      const message =
        err instanceof Error ? err.message : 'Unable to reach Santa at the workshop right now.';
      console.error('Santa chat error:', err);
      res.status(typeof status === 'number' && status >= 400 && status < 600 ? status : 500).json({
        error: message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`North Pole Direct Messenger listening on http://localhost:${PORT}`);
  });
}

startServer();
