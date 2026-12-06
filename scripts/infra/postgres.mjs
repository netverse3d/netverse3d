import { randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';
import { hostUrl, serviceUrl, SERVICES } from './postgres-config.mjs';

const { Client } = pg;
const SCHEMA = 'netverse_test_manager';
const identifier = (value) => `"${value.replaceAll('"', '""')}"`;
const literal = (value) => `'${value.replaceAll("'", "''")}'`;
const marker = (id) => `netverse-test:${id}`;

export async function connectHost(value) {
  const url = hostUrl(value);
  const client = new Client({ connectionString: url.toString(), connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    await client.query('SELECT 1');
    return client;
  } catch {
    await client.end().catch(() => {});
    throw new Error(
      'Could not authenticate to PostgreSQL host on port 5432; check the machine configuration',
    );
  }
}

export async function preflight(config, { development = false } = {}) {
  if (!config.host) return;
  const admin = hostUrl(config.values.NETVERSE_PG_ADMIN_URL);
  if (admin.pathname !== '/postgres')
    throw new Error('The manager must connect to the postgres maintenance database');
  const connection = await connectHost(admin.toString());
  await connection.end();
  if (development) {
    const seen = new Set();
    for (const service of SERVICES) {
      const value = serviceUrl(config, service);
      const url = new URL(value);
      if (seen.has(url.pathname))
        throw new Error('Development services must own separate databases');
      seen.add(url.pathname);
      const client = await connectHost(value);
      try {
        const result = await client.query(
          'SELECT r.rolsuper, r.rolcreatedb, r.rolcreaterole, d.datdba = r.oid AS owns_database FROM pg_roles r JOIN pg_database d ON d.datname = current_database() WHERE r.rolname = current_user',
        );
        const role = result.rows[0];
        if (!role?.owns_database || role.rolsuper || role.rolcreatedb || role.rolcreaterole)
          throw new Error('Development services require a dedicated restricted database owner');
      } finally {
        await client.end();
      }
    }
  }
}

export async function initialize(client) {
  await client.query('BEGIN');
  try {
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('netverse-test-manager-init', 0))",
    );
    await client.query(`CREATE SCHEMA IF NOT EXISTS ${SCHEMA}`);
    await client.query(`REVOKE ALL ON SCHEMA ${SCHEMA} FROM PUBLIC`);
    await client.query(`CREATE TABLE IF NOT EXISTS ${SCHEMA}.runs (
      id text PRIMARY KEY, service text NOT NULL, database_name text NOT NULL UNIQUE,
      role_name text NOT NULL UNIQUE, worktree text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), database_oid oid, role_oid oid,
      kind text NOT NULL DEFAULT 'test' CHECK (kind IN ('test', 'dev'))
    )`);
    await client.query(`REVOKE ALL ON ${SCHEMA}.runs FROM PUBLIC`);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

export function ownedResource(run, resource) {
  return Boolean(
    resource &&
    String(resource.oid) === String(run.database_oid) &&
    String(resource.owner) === String(run.role_oid) &&
    resource.comment === marker(run.id),
  );
}

export async function allocate(client, adminValue, service, worktree, kind = 'test') {
  if (!['test', 'dev'].includes(kind)) throw new Error('Unknown database lifecycle');
  if (!SERVICES.includes(service)) throw new Error('Unknown test database service');
  await initialize(client);
  const id = randomUUID();
  const suffix = id.replaceAll('-', '');
  const name = `nv_${kind}_${service}_${suffix}`;
  const role = `nv_${kind}_${suffix}`;
  const password = randomBytes(32).toString('hex');
  await client.query('SELECT pg_advisory_lock(hashtextextended($1, 0))', [marker(id)]);
  const run = { id, service, database_name: name, role_name: role, worktree, kind };
  await client.query(
    `INSERT INTO ${SCHEMA}.runs (id, service, database_name, role_name, worktree, kind) VALUES ($1,$2,$3,$4,$5,$6)`,
    [id, service, name, role, worktree, kind],
  );
  try {
    await client.query('BEGIN');
    try {
      await client.query(
        `CREATE ROLE ${identifier(role)} LOGIN PASSWORD ${literal(password)} NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`,
      );
      await client.query(`COMMENT ON ROLE ${identifier(role)} IS ${literal(marker(id))}`);
      await client.query(
        `UPDATE ${SCHEMA}.runs SET role_oid = (SELECT oid FROM pg_roles WHERE rolname = $2) WHERE id = $1`,
        [id, role],
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
    await client.query(
      `CREATE DATABASE ${identifier(name)} OWNER ${identifier(role)} TEMPLATE template0`,
    );
    await client.query(`COMMENT ON DATABASE ${identifier(name)} IS ${literal(marker(id))}`);
    await client.query(`REVOKE ALL ON DATABASE ${identifier(name)} FROM PUBLIC`);
    const updated = await client.query(
      `UPDATE ${SCHEMA}.runs SET database_oid = (SELECT oid FROM pg_database WHERE datname = $2) WHERE id = $1 RETURNING *`,
      [id, name],
    );
    Object.assign(run, updated.rows[0]);
    const url = hostUrl(adminValue);
    url.username = role;
    url.password = password;
    url.pathname = `/${name}`;
    url.search = '';
    return { run, url: url.toString() };
  } catch {
    await cleanup(client, run).catch(() => {});
    throw new Error(
      'Could not provision the test database; inspect db:status for retained resources',
    );
  }
}

export async function inventory(client) {
  await initialize(client);
  return (await client.query(`SELECT * FROM ${SCHEMA}.runs ORDER BY created_at`)).rows;
}

export async function cleanup(client, run) {
  const current = (await client.query(`SELECT * FROM ${SCHEMA}.runs WHERE id = $1`, [run.id]))
    .rows[0];
  if (!current) return 'absent';
  const locked = await client.query(
    'SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS acquired',
    [marker(run.id)],
  );
  if (!locked.rows[0].acquired) return 'active';
  try {
    const sessions = await client.query(
      'SELECT 1 FROM pg_stat_activity WHERE datname = $1 OR usename = $2 LIMIT 1',
      [current.database_name, current.role_name],
    );
    if (sessions.rowCount) return 'active';
    const db = (
      await client.query(
        "SELECT oid, datdba AS owner, shobj_description(oid, 'pg_database') AS comment FROM pg_database WHERE datname = $1",
        [current.database_name],
      )
    ).rows[0];
    const role = (
      await client.query(
        "SELECT oid, shobj_description(oid, 'pg_authid') AS comment FROM pg_roles WHERE rolname = $1",
        [current.role_name],
      )
    ).rows[0];
    if (
      role &&
      (String(role.oid) !== String(current.role_oid) || role.comment !== marker(current.id))
    )
      return 'unverified';
    const pendingOwnedDatabase =
      db &&
      !current.database_oid &&
      role &&
      String(db.owner) === String(current.role_oid) &&
      (db.comment === null || db.comment === marker(current.id));
    if (db && !ownedResource(current, db) && !pendingOwnedDatabase) return 'unverified';
    if (db) await client.query(`DROP DATABASE ${identifier(current.database_name)}`);
    if (role) await client.query(`DROP ROLE ${identifier(current.role_name)}`);
    await client.query(`DELETE FROM ${SCHEMA}.runs WHERE id = $1`, [current.id]);
    return 'removed';
  } finally {
    await client.query('SELECT pg_advisory_unlock(hashtextextended($1, 0))', [marker(run.id)]);
  }
}

export async function reap(client, apply = false) {
  const results = [];
  for (const run of await inventory(client)) {
    if (run.kind !== 'test') continue;
    if (apply)
      results.push({ id: run.id, database: run.database_name, result: await cleanup(client, run) });
    else
      results.push({
        id: run.id,
        database: run.database_name,
        result: 'dry-run; use --apply to verify ownership and remove inactive resources',
      });
  }
  return results;
}
