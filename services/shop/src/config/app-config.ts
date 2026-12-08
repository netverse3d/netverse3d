import { KitConfig } from '@netverse/nest-kit';
import { Env } from './env.schema';

export class AppConfig extends KitConfig {
  readonly service;
  readonly http;
  readonly database;
  readonly log;
  readonly swagger;
  readonly rateLimit;
  readonly auth;
  readonly events;
  readonly jobs = { enabled: false, outboxRelayIntervalMs: 5000, outboxMaxAttempts: 12 };

  constructor(env: Env) {
    super();
    this.service = {
      name: env.SERVICE_NAME,
      version: env.SERVICE_VERSION,
      environment: env.NODE_ENV,
    };
    this.database = { url: env.DATABASE_URL, timeoutMs: env.DATABASE_CONNECT_TIMEOUT_MS };
    this.http = {
      port: env.PORT,
      corsOrigins: env.CORS_ORIGINS,
      trustProxyHops: env.TRUST_PROXY_HOPS,
      bodyLimit: env.BODY_LIMIT,
      requestTimeoutMs: env.REQUEST_TIMEOUT_MS,
    };
    this.log = { level: env.LOG_LEVEL, pretty: env.LOG_PRETTY ?? env.NODE_ENV === 'development' };
    this.swagger = { enabled: env.NODE_ENV !== 'production' && (env.SWAGGER_ENABLED ?? true) };
    this.rateLimit = { ttlMs: env.RATE_LIMIT_TTL_MS, max: env.RATE_LIMIT_MAX };
    this.auth = {
      jwksUrl: env.AUTH_JWKS_URL,
      issuer: env.AUTH_ISSUER,
      audience: env.AUTH_AUDIENCE,
      rolesClaim: env.AUTH_ROLES_CLAIM,
      tenantClaim: env.AUTH_TENANT_CLAIM,
    };
    this.events = { brokers: env.KAFKA_BROKERS };
  }
}
