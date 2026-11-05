import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().min(1).default('postgresql://postgres:postgres@localhost:5432/bebidas_express'),
  JWT_SECRET: z.string().min(16).default('dev-secret-key-at-least-16'),
  SESSION_SECRET: z.string().min(16).default('session-secret-key-at-least-16'),
});

export const env = envSchema.parse(process.env);
