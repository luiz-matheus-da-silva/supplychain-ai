
import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

// Carrega o .env localizado na raiz do monorepo.
const envPath = path.resolve(process.cwd(), '../../.env');

dotenv.config({
  path: envPath,
});

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),

  API_HOST: z.string().trim().default('0.0.0.0'),

  API_PORT: z.coerce.number().int().positive().default(3000),

  CORS_ORIGIN: z.string().url().default('http://localhost:5173'),

  DATABASE_URL: z
    .string()
    .trim()
    .min(1, 'DATABASE_URL não foi definida.'),

  OLLAMA_BASE_URL: z
    .string()
    .url()
    .default('http://localhost:11434'),

  OLLAMA_MODEL: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().trim().optional(),
  ),

  JWT_SECRET: z.string().min(16),

  DATASET_PATH: z.string().trim().min(1).default('./data/olist/raw'),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error('Erro na configuração das variáveis de ambiente:');
  console.error(z.prettifyError(result.error));
  process.exit(1);
}

export const env = result.data;

export type Env = z.infer<typeof envSchema>;
