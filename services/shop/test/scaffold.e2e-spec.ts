import 'reflect-metadata';
import { spawnSync } from 'node:child_process';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { KitConfig, setupApp } from '@netverse/nest-kit';
import { Client } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import {
  provisionShopDatabase,
  verifyShopDatabase,
} from '../src/infrastructure/prisma/database-ownership';

const databaseUrl = process.env.DATABASE_URL!;
const adminUrl = process.env.SHOP_TEST_ADMIN_URL!;
let admin: Client;
let app: NestExpressApplication | undefined;

async function queryDatabase(name: string, sql: string) {
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  const client = new Client({ connectionString: url.href });
  try {
    await client.connect();
    return await client.query(sql);
  } finally {
    await client.end();
  }
}

function migrate() {
  const pnpmPath = process.env.npm_execpath!;
  const nativeExecutable = pnpmPath.endsWith('.exe');
  return spawnSync(
    nativeExecutable ? pnpmPath : process.execPath,
    [...(nativeExecutable ? [] : [pnpmPath]), 'prisma:migrate:deploy'],
    {
      encoding: 'utf8',
      timeout: 60000,
      env: process.env,
    },
  );
}

beforeAll(async () => {
  if (!process.env.SHOP_TEST_FIXTURE?.startsWith('netverse-shop-test-') || !adminUrl) {
    throw new Error('Run test:e2e to create an owned isolated PostgreSQL fixture');
  }
  admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query('CREATE DATABASE core');
  await queryDatabase(
    'core',
    "CREATE TABLE sentinel (value text); INSERT INTO sentinel VALUES ('preserve-core')",
  );
});

afterAll(async () => {
  await app?.close();
  await admin?.end();
});

describe('Shop với PostgreSQL cô lập do bộ kiểm sở hữu', () => {
  it('database trùng tên chưa xác minh: cả provision cạnh tranh và migration đều dừng, dữ liệu không đổi', async () => {
    await admin.query('CREATE DATABASE shop OWNER shop');
    await queryDatabase(
      'shop',
      "CREATE TABLE sentinel (value text); INSERT INTO sentinel VALUES ('unverified-shop')",
    );
    const results = await Promise.allSettled([
      provisionShopDatabase(databaseUrl, adminUrl),
      provisionShopDatabase(databaseUrl, adminUrl),
    ]);
    expect(
      results.every(
        (result) => result.status === 'rejected' && String(result.reason).includes('unverified'),
      ),
    ).toBe(true);
    await expect(verifyShopDatabase(databaseUrl)).rejects.toThrow('unverified');
    const migration = migrate();
    expect(migration.status).not.toBe(0);
    expect(`${migration.stdout}${migration.stderr}`).toContain('unverified');
    expect((await queryDatabase('shop', 'TABLE sentinel')).rows).toEqual([
      { value: 'unverified-shop' },
    ]);
    expect(
      (await queryDatabase('shop', "SELECT to_regclass('public._prisma_migrations') AS table_name"))
        .rows[0].table_name,
    ).toBeNull();
    await admin.query('ALTER DATABASE shop RENAME TO unverified_shop_fixture');
  });

  it('tạo mới cạnh tranh chỉ một lần và giữ nguyên core cùng database chưa xác minh', async () => {
    const results = await Promise.all([
      provisionShopDatabase(databaseUrl, adminUrl),
      provisionShopDatabase(databaseUrl, adminUrl),
    ]);
    expect(results.sort()).toEqual(['created', 'existing']);
    await expect(verifyShopDatabase(databaseUrl)).resolves.toBeUndefined();
    expect((await queryDatabase('core', 'TABLE sentinel')).rows).toEqual([
      { value: 'preserve-core' },
    ]);
    expect((await queryDatabase('unverified_shop_fixture', 'TABLE sentinel')).rows).toEqual([
      { value: 'unverified-shop' },
    ]);
  });

  it('migrate được và provision lặp trên database có dữ liệu không làm mất dữ liệu', async () => {
    const migration = migrate();
    expect({ status: migration.status, output: `${migration.stdout}${migration.stderr}` }).toEqual({
      status: 0,
      output: expect.any(String),
    });
    await queryDatabase(
      'shop',
      "CREATE TABLE sentinel (value text); INSERT INTO sentinel VALUES ('preserve-shop')",
    );
    expect(await provisionShopDatabase(databaseUrl, adminUrl)).toBe('existing');
    expect(await provisionShopDatabase(databaseUrl, adminUrl)).toBe('existing');
    expect((await queryDatabase('shop', 'TABLE sentinel')).rows).toEqual([
      { value: 'preserve-shop' },
    ]);
    expect(
      (
        await queryDatabase(
          'shop',
          "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
        )
      ).rows.map((row) => row.tablename),
    ).toEqual(['_prisma_migrations', 'audit_logs', 'outbox_events', 'sentinel']);
  });

  it('chủ sở hữu sai hoặc role đặc quyền đều bị chặn dù có marker', async () => {
    await admin.query('ALTER DATABASE shop OWNER TO postgres');
    await expect(provisionShopDatabase(databaseUrl, adminUrl)).rejects.toThrow('unverified');
    await expect(verifyShopDatabase(databaseUrl)).rejects.toThrow('unverified');
    await admin.query('ALTER DATABASE shop OWNER TO shop');
    await admin.query('ALTER ROLE shop CREATEDB');
    await expect(provisionShopDatabase(databaseUrl, adminUrl)).rejects.toThrow('restricted');
    await expect(verifyShopDatabase(databaseUrl)).rejects.toThrow('restricted');
    await admin.query('ALTER ROLE shop NOCREATEDB');
  });

  it('health kiểm PostgreSQL thật: sẵn sàng 200, mất DB 503 nhưng liveness vẫn 200, phục hồi 200', async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
      bodyParser: false,
    });
    setupApp(app, app.get(KitConfig));
    await app.init();
    await request(app.getHttpServer()).get('/livez').expect(200);
    await request(app.getHttpServer()).get('/healthz').expect(200);
    await admin.query('ALTER DATABASE shop ALLOW_CONNECTIONS false');
    await admin.query(
      "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'shop'",
    );
    try {
      await request(app.getHttpServer()).get('/healthz').expect(503);
      await request(app.getHttpServer()).get('/livez').expect(200);
      await app.close();
      const restarted = await Test.createTestingModule({ imports: [AppModule] }).compile();
      app = restarted.createNestApplication<NestExpressApplication>({
        logger: false,
        bodyParser: false,
      });
      setupApp(app, app.get(KitConfig));
      await app.init();
      await request(app.getHttpServer()).get('/livez').expect(200);
      await request(app.getHttpServer()).get('/healthz').expect(503);
    } finally {
      await admin.query('ALTER DATABASE shop ALLOW_CONNECTIONS true');
    }
    await request(app.getHttpServer()).get('/healthz').expect(200);
    await request(app.getHttpServer()).get('/v1/shops').expect(404);
    expect((await queryDatabase('core', 'TABLE sentinel')).rows).toEqual([
      { value: 'preserve-core' },
    ]);
  });
});
