import { parseEnvWith, sampleSecretNames } from '@netverse/nest-kit';
import { z } from 'zod';
import { shopDatabaseUrl } from '../infrastructure/prisma/database-ownership';

const booleanFlag = z.enum(['true', 'false']).transform((value) => value === 'true');
const list = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );
const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    SERVICE_NAME: z.literal('shop').default('shop'),
    SERVICE_VERSION: z.string().min(1).default('0.1.0'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.url().refine((value) => {
      try {
        shopDatabaseUrl(value);
        return true;
      } catch {
        return false;
      }
    }, 'must identify the dedicated shop PostgreSQL database'),
    DATABASE_CONNECT_TIMEOUT_MS: positiveInt(5000),
    AUTH_JWKS_URL: z.url(),
    AUTH_ISSUER: z.string().min(1),
    AUTH_AUDIENCE: z.string().min(1),
    AUTH_ROLES_CLAIM: z.string().min(1).default('roles'),
    AUTH_TENANT_CLAIM: z.string().min(1).default('tenant_id'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    LOG_PRETTY: booleanFlag.optional(),
    CORS_ORIGINS: list,
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
    BODY_LIMIT: z.string().min(1).default('1mb'),
    REQUEST_TIMEOUT_MS: positiveInt(30000),
    SWAGGER_ENABLED: booleanFlag.optional(),
    RATE_LIMIT_TTL_MS: positiveInt(60000),
    RATE_LIMIT_MAX: positiveInt(120),
    KAFKA_BROKERS: list,
  })
  .superRefine((env, context) => {
    if (env.NODE_ENV !== 'production') return;
    if (!env.KAFKA_BROKERS.length)
      context.addIssue({
        code: 'custom',
        path: ['KAFKA_BROKERS'],
        message: 'is required in production',
      });
    for (const name of sampleSecretNames(env, ['DATABASE_URL'])) {
      context.addIssue({
        code: 'custom',
        path: [name],
        message: 'sample value is not allowed in production',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;
export function parseEnv(source: Record<string, string | undefined>): Env {
  return parseEnvWith(envSchema, source);
}
