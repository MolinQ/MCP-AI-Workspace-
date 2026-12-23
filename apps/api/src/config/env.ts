import { z } from 'zod';

const commaSeparated = z.string().transform((value) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
);

const optionalSecret = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  WEB_ORIGIN: z.string().default('http://localhost:4200'),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  COOKIE_SECURE: z.stringbool().default(false),
  LOCAL_LLM_BASE_URL: z.string().default('http://localhost:11434/v1'),
  LOCAL_LLM_MODEL: z.string().default('qwen2.5:7b'),
  CLOUD_LLM_NAME: z.string().default('OpenRouter'),
  CLOUD_LLM_BASE_URL: z.string().default('https://openrouter.ai/api/v1'),
  CLOUD_LLM_API_KEY: optionalSecret,
  CLOUD_LLM_MODELS: commaSeparated
    .pipe(z.tuple([z.string()], z.string()))
    .prefault(
      'openai/gpt-6.2-sol,anthropic/claude-sonnet-5.6,google/gemini-helium,z-ai/glm-5.3:free',
    ),
  MCP_STDIO_COMMANDS: commaSeparated.prefault(
    'npx,node,uvx,python,python3,docker,tsx',
  ),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
