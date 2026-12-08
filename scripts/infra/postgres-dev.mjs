import { chmodSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { postgresConfig, SERVICES } from './postgres-config.mjs';
import { allocate, cleanup, connectHost, inventory, preflight } from './postgres.mjs';

async function main() {
  const config = postgresConfig();
  if (!config.host) throw new Error('Host mode is required');
  await preflight(config);
  const client = await connectHost(config.values.NETVERSE_PG_ADMIN_URL);
  try {
    await client.query("SELECT pg_advisory_lock(hashtextextended('netverse-dev-init', 0))");
    for (const service of SERVICES) {
      const latest = postgresConfig();
      const key = `NETVERSE_PG_${service.toUpperCase()}_URL`;
      if (latest.values[key]) {
        const existing = await connectHost(latest.values[key]);
        await existing.end();
        continue;
      }
      if ((await inventory(client)).some((run) => run.kind === 'dev' && run.service === service))
        throw new Error(
          'Development credentials need recovery; refusing another persistent database',
        );
      const { run, url } = await allocate(
        client,
        latest.values.NETVERSE_PG_ADMIN_URL,
        service,
        process.cwd(),
        'dev',
      );
      try {
        const temporary = `${latest.path}.${process.pid}.tmp`;
        writeFileSync(
          temporary,
          `${readFileSync(latest.path, 'utf8').trimEnd()}\n${key}=${url}\n`,
          { mode: 0o600 },
        );
        chmodSync(temporary, 0o600);
        renameSync(temporary, latest.path);
      } catch {
        await cleanup(client, run);
        throw new Error('Could not persist development credentials');
      }
      console.log(`Development database ready: ${service}`);
    }
  } finally {
    await client.end();
  }
}

main().catch(() => {
  console.error(
    'Development database initialization stopped; check host credentials and inspect existing resources before retrying. No existing database was deleted.',
  );
  process.exitCode = 1;
});
