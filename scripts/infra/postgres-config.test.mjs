import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  hostCompose,
  hostKubernetes,
  hostPlatform,
  hostUrl,
  postgresConfig,
  SERVICES,
} from './postgres-config.mjs';

const config = {
  values: Object.fromEntries(
    SERVICES.map((name) => [
      `NETVERSE_PG_${name.toUpperCase()}_URL`,
      `postgresql://${name}:fake@127.0.0.1:5432/dev_${name}`,
    ]),
  ),
};

test('chỉ nhận PostgreSQL host cổng 5432 và từ chối đích có thể chuyển server', () => {
  assert.equal(hostUrl('postgresql://test:fake@localhost/db').hostname, '127.0.0.1');
  for (const url of [
    'postgresql://test@remote/db',
    'postgresql://test@localhost:55432/db',
    'postgresql://test@localhost/db?host=remote',
    'postgresql://test@localhost/db?options=x',
    'http://localhost/db',
  ]) {
    assert.throws(() => hostUrl(url));
  }
});

test('máy chưa cấu hình giữ đường cũ nhưng cấu hình host thiếu credential không fallback', () => {
  assert.equal(postgresConfig({}, '/nonexistent/netverse-config').host, false);
  assert.equal(
    postgresConfig({ NETVERSE_PG_MODE: 'host' }, '/nonexistent/netverse-config').host,
    true,
  );
  assert.throws(() =>
    hostCompose(
      {
        services: {
          identity: { environment: { DATABASE_URL: 'postgresql://test@postgres/identity' } },
        },
      },
      { values: {} },
    ),
  );
});

test('Compose host bỏ server volume và phụ thuộc PostgreSQL, đổi cả app, migration lẫn seed', () => {
  const app = {
    environment: { DATABASE_URL: 'postgresql://test@postgres/identity' },
    depends_on: {
      postgres: { condition: 'service_healthy' },
      kafka: { condition: 'service_healthy' },
    },
  };
  const source = {
    services: { postgres: {}, identity: app, 'identity-migrate': app, 'identity-seed': app },
    volumes: { 'postgres-data': {}, 'kafka-data': {} },
  };
  const result = hostCompose(source, config);
  assert.equal(result.services.postgres, undefined);
  assert.equal(result.volumes['postgres-data'], undefined);
  for (const name of ['identity', 'identity-migrate', 'identity-seed']) {
    const url = new URL(result.services[name].environment.DATABASE_URL);
    assert.equal(url.hostname, 'host.docker.internal');
    assert.equal(url.pathname, '/dev_identity');
    assert.equal(result.services[name].depends_on.postgres, undefined);
    assert.ok(result.services[name].depends_on.kafka);
  }
  assert.ok(source.services.postgres);
});

test('Kubernetes host không còn CNPG và không làm đổi manifest nguồn', () => {
  const source = [
    { apiVersion: 'postgresql.cnpg.io/v1', kind: 'Cluster' },
    {
      kind: 'Deployment',
      metadata: { name: 'identity' },
      spec: {
        template: {
          spec: {
            containers: [{ env: [{ name: 'DATABASE_URL', value: 'old' }] }],
            initContainers: [{ env: [{ name: 'DATABASE_URL', value: 'old' }] }],
          },
        },
      },
    },
  ];
  const result = hostKubernetes(source, config);
  assert.equal(result.length, 2);
  for (const container of [
    ...result[0].spec.template.spec.containers,
    ...result[0].spec.template.spec.initContainers,
  ])
    assert.equal(container.env[0].valueFrom.secretKeyRef.name, 'host-pg-identity');
  assert.match(result[1].stringData.DATABASE_URL, /@host.k3d.internal:5432\/dev_identity$/);
  assert.equal(source[1].spec.template.spec.containers[0].env[0].value, 'old');
});

test('Compose nhận extra_hosts dạng map do Docker render', () => {
  const result = hostCompose(
    {
      services: {
        identity: {
          environment: { DATABASE_URL: 'postgresql://test@postgres/identity' },
          extra_hosts: { other: 'host-gateway' },
        },
      },
    },
    config,
  );
  assert.equal(result.services.identity.extra_hosts['host.docker.internal'], 'host-gateway');
  assert.equal(result.services.identity.extra_hosts.other, 'host-gateway');
});

test('platform host bỏ operator và quyền CNPG nhưng giữ Traefik và Strimzi', () => {
  const docs = [
    { kind: 'Deployment', metadata: { namespace: 'cnpg-system', name: 'cnpg-controller-manager' } },
    { kind: 'ClusterRole', metadata: { name: 'cnpg-manager' } },
    {
      kind: 'CustomResourceDefinition',
      metadata: { name: 'clusters.postgresql.cnpg.io' },
      spec: { group: 'postgresql.cnpg.io' },
    },
    { kind: 'Deployment', metadata: { namespace: 'strimzi', name: 'strimzi-cluster-operator' } },
    { kind: 'Deployment', metadata: { namespace: 'netverse-system', name: 'traefik' } },
  ];
  assert.deepEqual(
    hostPlatform(docs).map((doc) => doc.metadata.name),
    ['strimzi-cluster-operator', 'traefik'],
  );
});
