import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { postgresConfig, SERVICES } from './postgres-config.mjs';
import { allocate, cleanup, connectHost, inventory, preflight, reap } from './postgres.mjs';

export function runChild(command, args, env, abortSignal) {
  if (abortSignal?.aborted) return Promise.resolve(143);
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      env,
      detached: process.platform !== 'win32',
    });
    const forward = (signal) => {
      try {
        if (process.platform === 'win32') child.kill(signal);
        else process.kill(-child.pid, signal);
      } catch (error) {
        if (error.code !== 'ESRCH') reject(error);
      }
    };
    const interrupt = () => forward('SIGINT');
    const terminate = () => forward(abortSignal?.reason === 'SIGINT' ? 'SIGINT' : 'SIGTERM');
    abortSignal?.addEventListener('abort', terminate, { once: true });
    if (!abortSignal) {
      process.on('SIGINT', interrupt);
      process.on('SIGTERM', terminate);
    }
    const done = () => {
      process.off('SIGINT', interrupt);
      process.off('SIGTERM', terminate);
      abortSignal?.removeEventListener('abort', terminate);
    };
    child.on('error', (error) => {
      done();
      reject(error);
    });
    child.on('exit', (code, signal) => {
      done();
      resolve(code ?? (signal === 'SIGINT' ? 130 : 143));
    });
  });
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const config = postgresConfig();
  if (SERVICES.includes(command) && !args.length)
    process.chdir(fileURLToPath(new URL(`../../services/${command}/`, import.meta.url)));
  if (!SERVICES.includes(command) && !['status', 'reap'].includes(command))
    throw new Error('Usage: db:test <service> [-- command args] | db:status | db:reap [--apply]');
  if (!config.host) {
    if (!SERVICES.includes(command)) throw new Error('Configure PostgreSQL host mode first');
    if (args.length) throw new Error('Custom test commands require managed PostgreSQL host mode');
    const migrated = await runChild('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], process.env);
    process.exitCode =
      migrated ||
      (await runChild(
        'pnpm',
        ['exec', 'jest', '--config', 'test/jest-e2e.json', '--runInBand'],
        process.env,
      ));
    return;
  }
  await preflight(config);
  const client = await connectHost(config.values.NETVERSE_PG_ADMIN_URL);
  const controller = new AbortController();
  client.on('error', () => controller.abort('SIGTERM'));
  const interrupt = () => controller.abort('SIGINT');
  const terminate = () => controller.abort('SIGTERM');
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', terminate);
  try {
    if (command === 'status') {
      console.log(JSON.stringify(await inventory(client), null, 2));
      return;
    }
    if (command === 'reap') {
      const results = await reap(client, args.includes('--apply'));
      console.log(JSON.stringify(results, null, 2));
      if (results.some((entry) => entry.result === 'unverified')) process.exitCode = 1;
      return;
    }
    await reap(client, true);
    const { run, url } = await allocate(
      client,
      config.values.NETVERSE_PG_ADMIN_URL,
      command,
      process.cwd(),
    );
    try {
      const env = { ...process.env, DATABASE_URL: url, PAYMENT_IT_DATABASE_URL: url };
      for (const key of Object.keys(env))
        if (key.startsWith('NETVERSE_PG_') || key.startsWith('PG')) delete env[key];
      if (args[0] === '--' && args[1])
        process.exitCode = await runChild(args[1], args.slice(2), env, controller.signal);
      else {
        const migrated = await runChild(
          'pnpm',
          ['exec', 'prisma', 'migrate', 'deploy'],
          env,
          controller.signal,
        );
        process.exitCode =
          migrated ||
          (await runChild(
            'pnpm',
            ['exec', 'jest', '--config', 'test/jest-e2e.json', '--runInBand'],
            env,
            controller.signal,
          ));
      }
    } finally {
      const result = await cleanup(client, run);
      if (!['removed', 'absent'].includes(result)) {
        console.error(`Test database retained (${result}); inspect db:status and db:reap`);
        process.exitCode = 1;
      }
    }
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
    await client.end();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => {
    console.error(
      'PostgreSQL operation failed. Check host credentials, service URLs and db:status; no fallback server was started.',
    );
    process.exitCode = 1;
  });
}
