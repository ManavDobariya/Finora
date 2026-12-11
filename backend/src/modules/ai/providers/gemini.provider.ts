import { GoogleGenAI } from '@google/genai';
import { env } from '../../../config/env';
import { logger } from '../../../utils/logger';

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI | null {
  if (!env.GEMINI_API_KEY) return null;
  if (!client) {
    client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return client;
}

export interface GeminiGenerationResult {
  rawText: string;
  modelName: string;
  latencyMs: number;
  tokenUsage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  } | null;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Gemini request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export async function callGeminiWithRetry(params: {
  systemInstruction: string;
  userPrompt: string;
  timeoutMs?: number;
  maxRetries?: number;
}): Promise<GeminiGenerationResult> {
  const ai = getClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const maxRetries = params.maxRetries ?? 1;
  const timeoutMs = params.timeoutMs ?? 15_000;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const started = Date.now();
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: env.GEMINI_MODEL,
          system_instruction: params.systemInstruction,
          input: params.userPrompt,
          store: false
        }),
        timeoutMs
      );

      const latencyMs = Date.now() - started;
      const usage = interaction.usage
        ? {
            inputTokens: interaction.usage.total_input_tokens ?? 0,
            outputTokens: interaction.usage.total_output_tokens ?? 0,
            totalTokens: interaction.usage.total_tokens ?? 0
          }
        : null;

      logger.info('Gemini interaction completed', {
        model: env.GEMINI_MODEL,
        latencyMs,
        tokenUsage: usage
      });

      return {
        rawText: interaction.output_text || '',
        modelName: env.GEMINI_MODEL,
        latencyMs,
        tokenUsage: usage
      };
    } catch (err) {
      lastError = err;
      logger.warn('Gemini call attempt failed', {
        attempt: attempt + 1,
        reason: err instanceof Error ? err.message : 'unknown'
      });
      if (attempt < maxRetries) {
        const jitter = Math.floor(Math.random() * 300);
        await new Promise((r) => setTimeout(r, Math.pow(2, attempt) * 500 + jitter));
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Gemini provider failure');
}

export async function generateEmbedding(text: string): Promise<number[] | null> {
  const ai = getClient();
  if (!ai || env.NODE_ENV === 'test') return null;

  try {
    const res = await withTimeout(
      ai.models.embedContent({
        model: env.GEMINI_EMBEDDING_MODEL,
        contents: text.slice(0, 1500)
      }),
      6000
    );
    const values = res.embeddings?.[0]?.values;
    return Array.isArray(values) ? values : null;
  } catch {
    return null;
  }
}
