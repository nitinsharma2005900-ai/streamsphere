import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  DATABASE_URL: z.string().default('pglite://./data/streamsphere.pg'),
  REDIS_URL: z.string().optional().default(''),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-only-access-secret-key-32-chars!!'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-only-refresh-secret-key-32-chars!'),
  PLAYBACK_SIGNING_SECRET: z.string().min(16).default('dev-only-playback-hmac-secret-32-ch!'),
  WEBHOOK_HMAC_SECRET: z.string().min(16).default('dev-only-webhook-hmac-secret-32-chr!'),
  MEDIA_SERVICE_URL: z.string().default('http://localhost:8000'),
  MEDIA_SERVICE_API_KEY: z.string().default('dev-internal-media-key'),
  MEDIA_STORAGE_DIR: z.string().default(path.resolve(process.cwd(), '../../storage')),
  PAYMENT_SANDBOX_MODE: z.string().default('true'),
  EMAIL_SANDBOX_MODE: z.string().default('true'),
  CDN_BASE_URL: z.string().default('http://localhost:4000/cdn'),
});

export const env = envSchema.parse(process.env);
