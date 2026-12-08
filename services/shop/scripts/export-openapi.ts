import 'reflect-metadata';
import { exportOpenApiFile } from '@netverse/nest-kit/testing';
import { AppModule } from '../src/app.module';

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://shop:unused@localhost/shop',
  AUTH_JWKS_URL: 'http://localhost/jwks.json',
  AUTH_ISSUER: 'unused',
  AUTH_AUDIENCE: 'unused',
  LOG_LEVEL: 'silent',
  SWAGGER_ENABLED: 'false',
});
void exportOpenApiFile(AppModule, 'openapi.yaml');
