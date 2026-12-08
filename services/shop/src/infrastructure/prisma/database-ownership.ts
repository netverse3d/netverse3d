import { Client } from 'pg';

const marker = 'netverse:shop:v1';
const lockName = 'netverse:shop:provision:v1';
const timeoutMs = 5000;

export function shopDatabaseUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('DATABASE_URL must identify the dedicated shop PostgreSQL database');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    url.pathname !== '/shop' ||
    !url.username ||
    !url.hostname ||
    url.search ||
    url.hash
  ) {
    throw new Error('DATABASE_URL must identify shop without URL options');
  }
  return url;
}

function maintenanceUrl(target: URL): string {
  const url = new URL(target);
  url.pathname = '/postgres';
  return url.href;
}

async function withClient<T>(url: string, run: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({
    connectionString: url,
    connectionTimeoutMillis: timeoutMs,
    query_timeout: timeoutMs,
  });
  try {
    await client.connect();
    return await run(client);
  } finally {
    await client.end();
  }
}

async function validateOwner(client: Client, owner: string): Promise<void> {
  const result = await client.query(
    `SELECT rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls
     FROM pg_roles WHERE rolname = $1`,
    [owner],
  );
  const role = result.rows[0];
  if (
    !role ||
    !role.rolcanlogin ||
    role.rolsuper ||
    role.rolcreatedb ||
    role.rolcreaterole ||
    role.rolreplication ||
    role.rolbypassrls
  ) {
    throw new Error(
      'Shop owner must be an existing restricted login role; reconcile configuration',
    );
  }
}

async function databaseRecord(client: Client) {
  const result = await client.query(
    `SELECT pg_get_userbyid(datdba) AS owner, pg_encoding_to_char(encoding) AS encoding,
            datallowconn, datistemplate, shobj_description(oid, 'pg_database') AS marker
     FROM pg_database WHERE datname = 'shop'`,
  );
  return result.rows[0];
}

function assertOwned(record: Awaited<ReturnType<typeof databaseRecord>>, owner: string): void {
  if (
    !record ||
    record.owner !== owner ||
    record.encoding !== 'UTF8' ||
    !record.datallowconn ||
    record.datistemplate ||
    record.marker !== marker
  ) {
    throw new Error(
      'Shop database ownership is unverified; reconcile before provisioning or migration',
    );
  }
}

export async function verifyShopDatabase(databaseUrl: string): Promise<void> {
  const target = shopDatabaseUrl(databaseUrl);
  const owner = decodeURIComponent(target.username);
  await withClient(maintenanceUrl(target), async (client) => {
    await validateOwner(client, owner);
    assertOwned(await databaseRecord(client), owner);
  });
}

export async function provisionShopDatabase(
  databaseUrl: string,
  adminUrl: string,
): Promise<'created' | 'existing'> {
  const target = shopDatabaseUrl(databaseUrl);
  const owner = decodeURIComponent(target.username);
  let admin: URL;
  try {
    admin = new URL(adminUrl);
  } catch {
    throw new Error('SHOP_ADMIN_DATABASE_URL must identify the postgres maintenance database');
  }
  if (
    !['postgres:', 'postgresql:'].includes(admin.protocol) ||
    admin.hostname !== target.hostname ||
    (admin.port || '5432') !== (target.port || '5432') ||
    admin.pathname !== '/postgres' ||
    !admin.username ||
    admin.search ||
    admin.hash
  ) {
    throw new Error(
      'SHOP_ADMIN_DATABASE_URL must identify postgres on the same server without URL options',
    );
  }
  return withClient(admin.href, async (client) => {
    await client.query('SELECT pg_advisory_lock(hashtextextended($1, 0))', [lockName]);
    try {
      await validateOwner(client, owner);
      const existing = await databaseRecord(client);
      if (existing) {
        assertOwned(existing, owner);
        return 'existing';
      }
      const quotedOwner = `"${owner.replaceAll('"', '""')}"`;
      await client.query(
        `CREATE DATABASE shop WITH OWNER ${quotedOwner} ENCODING 'UTF8' TEMPLATE template0`,
      );
      await client.query(`COMMENT ON DATABASE shop IS '${marker}'`);
      assertOwned(await databaseRecord(client), owner);
      return 'created';
    } finally {
      await client.query('SELECT pg_advisory_unlock(hashtextextended($1, 0))', [lockName]);
    }
  });
}
