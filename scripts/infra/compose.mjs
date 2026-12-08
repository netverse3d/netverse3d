import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { postgresConfig, hostCompose } from './postgres-config.mjs';
import {
  ALL_SERVICES,
  findUnhealthyServices,
  httpProbes,
  parseComposeStatus,
  parseEnvFile,
} from './lib.mjs';

const ENV_FILE = existsSync('.env') ? '.env' : '.env.example';
const BASE_ARGS = [
  'compose',
  '--env-file',
  ENV_FILE,
  '-f',
  'infra/compose/compose.yaml',
  '--profile',
  'observability',
];
const PG_CONFIG = postgresConfig();
let hostDocument;
const EXPECTED_SERVICES = PG_CONFIG.host
  ? ALL_SERVICES.filter((name) => name !== 'postgres')
  : ALL_SERVICES;
if (process.argv[2] === 'apps')
  BASE_ARGS.push('-f', 'infra/compose/compose.dev.yaml', '--profile', 'apps');
const PROBE_ATTEMPTS = 40;
const PROBE_DELAY_MS = 3000;

function compose(args, options = {}) {
  const base = hostDocument
    ? [
        'compose',
        '--project-directory',
        'infra/compose',
        '-f',
        '-',
        '--profile',
        'observability',
        ...(process.argv[2] === 'apps' ? ['--profile', 'apps'] : []),
      ]
    : BASE_ARGS;
  return spawnSync('docker', [...base, ...args], {
    input: hostDocument,
    encoding: 'utf8',
    stdio: options.capture ? 'pipe' : hostDocument ? ['pipe', 'inherit', 'inherit'] : 'inherit',
  });
}

async function isReachable(url) {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(2000) })).ok;
  } catch {
    return false;
  }
}

async function waitForProbes(env) {
  const failed = [];
  for (const [service, url] of httpProbes(env)) {
    let reachable = false;
    for (let attempt = 0; attempt < PROBE_ATTEMPTS && !reachable; attempt += 1) {
      reachable = await isReachable(url);
      if (!reachable) await sleep(PROBE_DELAY_MS);
    }
    if (!reachable) failed.push(`${service}: ${url} did not respond`);
  }
  return failed;
}

async function smoke() {
  const up = compose(['up', '-d', '--wait', '--wait-timeout', '240']);
  if (up.status !== 0) console.error('docker compose up did not finish cleanly.');
  const status = compose(['ps', '--all', '--format', 'json'], { capture: true });
  const problems = findUnhealthyServices(parseComposeStatus(status.stdout), EXPECTED_SERVICES);
  if (problems.length === 0) {
    problems.push(...(await waitForProbes(parseEnvFile(readFileSync(ENV_FILE, 'utf8')))));
  }
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) {
    process.exitCode = 1;
    return;
  }
  console.log(`Infrastructure healthy: ${EXPECTED_SERVICES.join(', ')}.`);
}

async function main() {
  const command = process.argv[2];
  if (PG_CONFIG.host) {
    const { preflight } = await import('./postgres.mjs');
    if (['up', 'smoke', 'apps'].includes(command)) {
      await preflight(PG_CONFIG, { development: true });
      const existing = spawnSync(
        'docker',
        [...BASE_ARGS, 'ps', '--status', 'running', '--format', 'json', 'postgres'],
        { encoding: 'utf8' },
      );
      if (existing.status !== 0 || existing.stdout.trim())
        throw new Error('Inspect the existing Compose PostgreSQL before switching to host mode');
    }
    const rendered = spawnSync('docker', [...BASE_ARGS, 'config', '--format', 'json'], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    });
    if (rendered.status !== 0) throw new Error('Compose configuration could not be rendered');
    hostDocument = JSON.stringify(hostCompose(JSON.parse(rendered.stdout), PG_CONFIG));
  }
  if (command === 'smoke') await smoke();
  else if (['up', 'apps'].includes(command))
    process.exitCode = compose(['up', '-d', '--wait']).status ?? 1;
  else if (command === 'down') process.exitCode = compose(['down']).status ?? 1;
  else if (command === 'config') process.exitCode = compose(['config', '--quiet']).status ?? 1;
  else throw new Error('Usage: node scripts/infra/compose.mjs <up|apps|down|smoke|config>');
}

main().catch(() => {
  console.error(
    'Infrastructure stopped. Check PostgreSQL host credentials/service URLs and Compose configuration; no fallback server was started.',
  );
  process.exitCode = 1;
});
