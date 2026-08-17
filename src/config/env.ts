import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  TEST_DATABASE_URL: z.string().optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('[Config] Invalid environment variables:', parsedEnv.error.format());
  process.exit(1);
}

export const config = {
  env: parsedEnv.data.NODE_ENV,
  isProduction: parsedEnv.data.NODE_ENV === 'production',
  isTest: parsedEnv.data.NODE_ENV === 'test',
  server: {
    port: parsedEnv.data.PORT,
    host: parsedEnv.data.HOST,
  },
  db: {
    url:
      parsedEnv.data.NODE_ENV === 'test' && parsedEnv.data.TEST_DATABASE_URL
        ? parsedEnv.data.TEST_DATABASE_URL
        : parsedEnv.data.DATABASE_URL,
  },
} as const;

export type Config = typeof config;
