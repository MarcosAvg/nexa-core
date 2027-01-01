import { z } from 'zod'

const booleanString = z
  .string()
  .default('false')
  .pipe(z.enum(['true', 'false', '1', '0']))
  .transform((value) => value === 'true' || value === '1')

const postgresUrl = z
  .string()
  .refine(
    (value) => /^postgres(ql)?:\/\//.test(value),
    'must use postgres:// or postgresql://',
  )

const environmentSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3100),
  DATABASE_URL: postgresUrl,
  LEGACY_DATABASE_URL: postgresUrl.optional(),
  STATIC_DIR: z.string().min(1).optional(),
  FILES_DIR: z.string().min(1).default('data/files'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  TRUST_PROXY: booleanString,
  BODY_LIMIT_BYTES: z.coerce.number().int().positive().default(1_048_576),
  HEALTH_TIMEOUT_MS: z.coerce.number().int().min(100).default(2_000),
  SESSION_COOKIE_NAME: z.string().min(1).default('nexa_session'),
  SESSION_ABSOLUTE_TTL_HOURS: z.coerce.number().int().min(1).default(168),
  SESSION_IDLE_TTL_HOURS: z.coerce.number().int().min(1).default(24),
  SESSION_TOUCH_INTERVAL_SECONDS: z.coerce.number().int().min(0).default(60),
  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(1).default(5),
  LOGIN_MAX_IP_ATTEMPTS: z.coerce.number().int().min(1).default(20),
  LOGIN_WINDOW_MINUTES: z.coerce.number().int().min(1).default(15),
  PASSWORD_MIN_LENGTH: z.coerce.number().int().min(8).max(128).default(12),
})

export type AppConfig = z.infer<typeof environmentSchema> & {
  isProduction: boolean
}

export function parseConfig(env: NodeJS.ProcessEnv): AppConfig {
  const parsed = environmentSchema.safeParse(env)
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid environment configuration: ${details}`)
  }

  return {
    ...parsed.data,
    isProduction: parsed.data.NODE_ENV === 'production',
  }
}
