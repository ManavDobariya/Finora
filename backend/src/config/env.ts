import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/finora'),
  MONGODB_TEST_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/finora_test'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
  ACCESS_TOKEN_SECRET: z.string().min(16).default('finora_dev_access_secret_change_in_prod_9f3c7e21'),
  REFRESH_TOKEN_SECRET: z.string().min(16).default('finora_dev_refresh_secret_change_in_prod_4d8a1c69'),
  ACCESS_TOKEN_TTL_MIN: z.coerce.number().int().min(1).max(120).default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_EMBEDDING_MODEL: z.string().default('gemini-embedding-001'),
  UPLOAD_DIR: z.string().default('storage'),
  AI_DAILY_USER_QUOTA: z.coerce.number().int().min(1).max(1000).default(60)
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  NODE_ENV: process.env.VITEST === 'true' ? 'test' : parsed.data.NODE_ENV,
  corsOriginsList: parsed.data.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean)
};
