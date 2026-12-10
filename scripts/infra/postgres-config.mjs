import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

export const SERVICES = ['identity', 'media', 'notification', 'payment'];
export const DEFAULT_CONFIG = join(homedir(), '.config/netverse3d/postgres.env');

export function postgresConfig(env = process.env, path = env.NETVERSE_PG_CONFIG ?? DEFAULT_CONFIG) {
  const values = { ...(existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {}), ...env };
  const host = values.NETVERSE_PG_MODE === 'host' || Boolean(values.NETVERSE_PG_ADMIN_URL);
  return { host, values, path };
}

export function hostUrl(value, container = false) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('A PostgreSQL host URL is required in the machine configuration');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    (url.port && url.port !== '5432') ||
    !url.username ||
    !url.pathname.slice(1) ||
    Boolean(url.hash) ||
    [...url.searchParams.keys()].some((key) => key !== 'sslmode')
  ) {
    throw new Error('Local PostgreSQL must use the host instance on port 5432');
  }
  url.hostname = container ? 'host.docker.internal' : '127.0.0.1';
  url.port = '5432';
  return url;
}

export function serviceUrl(config, service, container = false) {
  if (!SERVICES.includes(service)) throw new Error('Unknown database service');
  const value = config.values[`NETVERSE_PG_${service.toUpperCase()}_URL`];
  const url = hostUrl(value, container);
  if (['postgres', 'template0', 'template1'].includes(url.pathname.slice(1))) {
    throw new Error('A dedicated development database is required for each service');
  }
  return url.toString();
}

export function hostCompose(document, config) {
  const result = structuredClone(document);
  delete result.services.postgres;
  if (result.volumes) delete result.volumes['postgres-data'];
  for (const [name, service] of Object.entries(result.services)) {
    if (service.depends_on) delete service.depends_on.postgres;
    if (service.environment?.DATABASE_URL) {
      const database = name.replace(/-(migrate|seed)$/, '');
      service.environment.DATABASE_URL = serviceUrl(config, database, true);
      const existing = service.extra_hosts ?? {};
      service.extra_hosts = Array.isArray(existing)
        ? [...new Set([...existing, 'host.docker.internal:host-gateway'])]
        : { ...existing, 'host.docker.internal': 'host-gateway' };
    }
  }
  return result;
}

export function hostKubernetes(documents, config) {
  const names = new Set(SERVICES.map((service) => `pg-${service}`));
  const used = new Set();
  const result = documents
    .filter((doc) => {
      if (!doc) return false;
      if (doc.apiVersion?.startsWith('postgresql.cnpg.io/')) return false;
      return !(doc.kind === 'Secret' && names.has(doc.metadata?.name));
    })
    .map((document) => {
      const doc = structuredClone(document);
      const spec = doc.spec?.template?.spec;
      for (const container of [...(spec?.containers ?? []), ...(spec?.initContainers ?? [])]) {
        const target = container.env?.find((entry) => entry.name === 'DATABASE_URL');
        if (!target) continue;
        const service = doc.metadata.name;
        serviceUrl(config, service);
        used.add(service);
        delete target.value;
        target.valueFrom = { secretKeyRef: { name: `host-pg-${service}`, key: 'DATABASE_URL' } };
        container.env = container.env.filter(
          (entry) => !['PG_USER', 'PG_PASSWORD'].includes(entry.name),
        );
      }
      return doc;
    });
  for (const service of used) {
    const url = new URL(serviceUrl(config, service, true));
    url.hostname = 'host.k3d.internal';
    result.push({
      apiVersion: 'v1',
      kind: 'Secret',
      metadata: { name: `host-pg-${service}`, namespace: 'netverse' },
      type: 'Opaque',
      stringData: { DATABASE_URL: url.toString() },
    });
  }
  return result;
}

export function hostPlatform(documents) {
  return documents.filter(
    (doc) =>
      doc &&
      doc.metadata?.namespace !== 'cnpg-system' &&
      doc.metadata?.name !== 'cnpg-system' &&
      !doc.metadata?.name?.startsWith('cnpg-') &&
      doc.spec?.group !== 'postgresql.cnpg.io' &&
      !doc.metadata?.name?.endsWith('.postgresql.cnpg.io'),
  );
}
