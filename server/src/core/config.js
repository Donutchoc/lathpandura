import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const isTest = process.env.NODE_ENV === 'test';

// Tests never read .env, so they can never reach the real database.
if (!isTest) {
  try {
    process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
}

const flag = z.enum(['true', 'false']);

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z.string().min(1).optional(),
    DB_SSL: flag.default('true'),
    DB_SSL_CA_FILE: z.string().min(1).optional(),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
    JWT_ACCESS_SECRET: z.string().min(32, 'must be at least 32 characters'),
    ACCESS_TOKEN_TTL_MIN: z.coerce.number().int().min(1).max(60).default(15),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(60).default(7),
    CORS_ORIGINS: z.string().default('http://localhost:5173'),
    COOKIE_SECURE: flag.optional(),
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    DEV_SIMULATOR: flag.default('false'),
    DEV_MEMORY_DB: flag.default('false'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
    TIMEZONE: z.string().regex(/^[A-Za-z_]+(\/[A-Za-z_]+)*$/).default('Asia/Colombo'),
    COMPANY_NAME: z.string().default('Lathpandura Agribiz Distributors Pvt Ltd'),
    COMPANY_ADDRESS: z.string().default(''),
    COMPANY_PHONE: z.string().default(''),
    COMPANY_VAT_NO: z.string().default(''),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'test' && !env.DATABASE_URL) {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'is required' });
    }
  });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  const message = `Invalid server configuration. Check server/.env:\n${lines.join('\n')}`;
  if (isTest) throw new Error(message);
  console.error(message);
  process.exit(1);
}

const env = parsed.data;
const isProduction = env.NODE_ENV === 'production';

export const config = Object.freeze({
  env: env.NODE_ENV,
  isProduction,
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,
  databaseUrl: env.DATABASE_URL,
  dbSsl: env.DB_SSL === 'true',
  dbSslCaFile: env.DB_SSL_CA_FILE,
  dbPoolMax: env.DB_POOL_MAX,
  jwtAccessSecret: env.JWT_ACCESS_SECRET,
  accessTokenTtlMin: env.ACCESS_TOKEN_TTL_MIN,
  refreshTokenTtlDays: env.REFRESH_TOKEN_TTL_DAYS,
  corsOrigins: env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean),
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : isProduction,
  trustProxy: env.TRUST_PROXY,
  // Development helper that plays the other modules. Never on in production.
  devSimulator: !isProduction && (env.DEV_SIMULATOR === 'true' || env.DEV_MEMORY_DB === 'true'),
  logLevel: env.LOG_LEVEL ?? (env.NODE_ENV === 'test' ? 'silent' : isProduction ? 'info' : 'debug'),
  timezone: env.TIMEZONE,
  company: Object.freeze({
    name: env.COMPANY_NAME,
    address: env.COMPANY_ADDRESS,
    phone: env.COMPANY_PHONE,
    vatNo: env.COMPANY_VAT_NO,
  }),
});

/** SQL for "today" in the business time zone. The zone name is validated above. */
export const SQL_TODAY = `(now() at time zone '${config.timezone}')::date`;
