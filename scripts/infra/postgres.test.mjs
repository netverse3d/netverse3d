import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  allocate,
  cleanup,
  connectHost,
  initialize,
  inventory,
  ownedResource,
  reap,
} from './postgres.mjs';
import { postgresConfig } from './postgres-config.mjs';

const run = { id: 'run-id', database_oid: 12, role_oid: 34 };
test('chỉ nhận quyền sở hữu khi OID database role và dấu nguồn cùng khớp', () => {
  const resource = { oid: 12, owner: 34, comment: 'netverse-test:run-id' };
  assert.equal(ownedResource(run, resource), true);
  for (const changed of [
    { ...resource, oid: 13 },
    { ...resource, owner: 35 },
    { ...resource, comment: 'unknown' },
    undefined,
  ])
    assert.equal(ownedResource(run, changed), false);
});

test('không dùng tên database làm bằng chứng quyền sở hữu', () => {
  assert.equal(
    ownedResource(run, {
      oid: 99,
      owner: 34,
      comment: 'netverse-test:run-id',
      name: 'nv_test_identity',
    }),
    false,
  );
});

test(
  'hai lượt thật cô lập, không reap lượt đang chạy và thu hồi phần sót sau ngắt kết nối',
  { skip: process.env.NETVERSE_PG_ACCEPTANCE !== '1' },
  async () => {
    const config = postgresConfig();
    const clients = await Promise.all(
      [0, 1, 2].map(() => connectHost(config.values.NETVERSE_PG_ADMIN_URL)),
    );
    const allocated = [];
    let testConnection;
    try {
      await initialize(clients[0]);
      const runs = await Promise.all(
        clients
          .slice(0, 2)
          .map((client) =>
            allocate(client, config.values.NETVERSE_PG_ADMIN_URL, 'identity', 'acceptance'),
          ),
      );
      allocated.push(...runs);
      assert.notEqual(runs[0].run.database_name, runs[1].run.database_name);
      assert.equal(await cleanup(clients[2], runs[0].run), 'active');
      testConnection = await connectHost(runs[0].url);
      await testConnection.query('CREATE TABLE acceptance (id int)');
      const forbidden = new URL(runs[0].url);
      forbidden.pathname = new URL(runs[1].url).pathname;
      await assert.rejects(() => connectHost(forbidden.toString()));
      await clients[0].end();
      assert.equal(await cleanup(clients[2], runs[0].run), 'active');
      await testConnection.end();
      testConnection = undefined;
      assert.equal(await cleanup(clients[2], runs[0].run), 'removed');
      await clients[1].end();
      const results = await reap(clients[2], true);
      assert.equal(results.find((entry) => entry.id === runs[1].run.id)?.result, 'removed');
      assert.equal(
        (await inventory(clients[2])).some((entry) =>
          runs.some(({ run: item }) => item.id === entry.id),
        ),
        false,
      );
    } finally {
      if (testConnection) await testConnection.end();
      await Promise.all(clients.slice(0, 2).map((client) => client.end()));
      for (const entry of allocated) await cleanup(clients[2], entry.run);
      await clients[2].end();
    }
  },
);

function recoveryClient({
  databaseOid = null,
  owner = 34,
  comment = null,
  roleComment = 'netverse-test:run-id',
  acquired = true,
  sessions = false,
} = {}) {
  const dropped = [];
  const client = {
    query: async (sql) => {
      if (sql.startsWith('SELECT *'))
        return {
          rows: [
            {
              ...run,
              database_oid: databaseOid,
              database_name: 'fixture',
              role_name: 'fixture_role',
            },
          ],
        };
      if (sql.includes('pg_try_advisory_lock')) return { rows: [{ acquired }] };
      if (sql.includes('pg_stat_activity')) return { rows: [], rowCount: sessions ? 1 : 0 };
      if (sql.includes('FROM pg_database')) return { rows: [{ oid: 12, owner, comment }] };
      if (sql.includes('FROM pg_roles')) return { rows: [{ oid: 34, comment: roleComment }] };
      if (sql.startsWith('DROP ')) dropped.push(sql);
      return { rows: [], rowCount: 0 };
    },
  };
  return { client, dropped };
}

test('thu hồi database cấp dở bằng role đã đăng ký trước khi lưu OID database', async () => {
  const { client, dropped } = recoveryClient();
  assert.equal(await cleanup(client, run), 'removed');
  assert.equal(dropped.length, 2);
});

test('giữ database cấp dở nếu owner hoặc dấu nguồn role không khớp', async () => {
  for (const options of [{ owner: 99 }, { roleComment: 'unknown' }, { comment: 'unknown' }]) {
    const { client, dropped } = recoveryClient(options);
    assert.equal(await cleanup(client, run), 'unverified');
    assert.equal(dropped.length, 0);
  }
});

test('không thu hồi khi lượt còn lease hoặc còn kết nối', async () => {
  for (const options of [{ acquired: false }, { sessions: true }]) {
    const { client, dropped } = recoveryClient(options);
    assert.equal(await cleanup(client, run), 'active');
    assert.equal(dropped.length, 0);
  }
});

test(
  'cấp phát lỗi sau CREATE DATABASE thu hồi được database chưa có marker và OID',
  { skip: process.env.NETVERSE_PG_ACCEPTANCE !== '1' },
  async () => {
    const config = postgresConfig();
    const client = await connectHost(config.values.NETVERSE_PG_ADMIN_URL);
    const original = client.query.bind(client);
    const before = new Set((await inventory(client)).map((entry) => entry.id));
    let injected = false;
    client.query = async (sql, ...args) => {
      const result = await original(sql, ...args);
      if (!injected && typeof sql === 'string' && sql.startsWith('CREATE DATABASE')) {
        injected = true;
        throw new Error('Injected provisioning interruption');
      }
      return result;
    };
    try {
      await assert.rejects(() =>
        allocate(client, config.values.NETVERSE_PG_ADMIN_URL, 'identity', 'fault-acceptance'),
      );
      assert.equal(injected, true);
      assert.equal(
        (await inventory(client)).some((entry) => !before.has(entry.id)),
        false,
      );
    } finally {
      await client.end();
    }
  },
);
