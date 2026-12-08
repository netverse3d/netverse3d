import { spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import pg from 'pg';

const name = `netverse-shop-test-${randomUUID()}`;
const password = randomBytes(24).toString('hex');
const rolePassword = randomBytes(24).toString('hex');
let containerId;

function docker(args) {
  const result = spawnSync('docker', args, { encoding: 'utf8', timeout: 180000 });
  if (result.status !== 0) throw new Error(`Docker fixture command failed: ${args[0]}`);
  return result.stdout.trim();
}

function removeFixture(id) {
  const label = docker([
    'inspect',
    '--format',
    '{{index .Config.Labels "netverse.shop.test"}}',
    id,
  ]);
  if (label !== name) throw new Error('Refusing to remove an unowned PostgreSQL fixture');
  docker(['rm', '--force', id]);
}

try {
  containerId = docker([
    'run',
    '--detach',
    '--rm',
    '--name',
    name,
    '--label',
    `netverse.shop.test=${name}`,
    '--publish',
    '127.0.0.1::5432',
    '--env',
    `POSTGRES_PASSWORD=${password}`,
    'postgres:17-alpine',
  ]);
  const binding = JSON.parse(
    docker(['inspect', '--format', '{{json .NetworkSettings.Ports}}', containerId]),
  )['5432/tcp'][0];
  const adminUrl = `postgresql://postgres:${password}@127.0.0.1:${binding.HostPort}/postgres`;
  const databaseUrl = `postgresql://shop:${rolePassword}@127.0.0.1:${binding.HostPort}/shop`;
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const client = new pg.Client({ connectionString: adminUrl, connectionTimeoutMillis: 1000 });
    try {
      await client.connect();
      ready = true;
      break;
    } catch {
      await setTimeout(500);
    } finally {
      await client.end();
    }
  }
  if (!ready) throw new Error('Isolated PostgreSQL fixture did not become ready');
  const client = new pg.Client({ connectionString: adminUrl });
  try {
    await client.connect();
    await client.query(
      `CREATE ROLE shop LOGIN PASSWORD '${rolePassword}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`,
    );
  } finally {
    await client.end();
  }
  const result = spawnSync(
    process.execPath,
    ['node_modules/jest/bin/jest.js', '--runInBand', '--config', 'test/jest-e2e.json'],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        SHOP_TEST_FIXTURE: name,
        SHOP_TEST_ADMIN_URL: adminUrl,
        DATABASE_URL: databaseUrl,
        AUTH_JWKS_URL: 'http://localhost/jwks.json',
        AUTH_ISSUER: 'test',
        AUTH_AUDIENCE: 'test',
        LOG_LEVEL: 'silent',
        LOG_PRETTY: 'false',
        SWAGGER_ENABLED: 'false',
      },
    },
  );
  process.exitCode = result.status ?? 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (containerId) {
    try {
      removeFixture(containerId);
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
