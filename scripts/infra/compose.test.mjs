import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, delimiter } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('Compose CI vẫn chạy trước khi cài thư viện PostgreSQL', () => {
  const directory = mkdtempSync(join(tmpdir(), 'netverse-compose-ci-'));
  try {
    for (const file of ['compose.mjs', 'lib.mjs', 'postgres-config.mjs'])
      copyFileSync(new URL(file, import.meta.url), join(directory, file));
    const docker = join(directory, 'docker');
    writeFileSync(docker, '#!/bin/sh\nexit 0\n');
    chmodSync(docker, 0o700);
    const result = spawnSync(process.execPath, [join(directory, 'compose.mjs'), 'config'], {
      cwd: directory,
      env: {
        ...process.env,
        PATH: `${directory}${delimiter}${process.env.PATH}`,
        NETVERSE_PG_CONFIG: join(directory, 'missing.env'),
        NETVERSE_PG_MODE: '',
        NETVERSE_PG_ADMIN_URL: '',
      },
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
