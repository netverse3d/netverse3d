import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { test } from 'node:test';
import { runChild } from './test-database.mjs';

test('giữ đúng mã thành công và thất bại của lệnh test', async () => {
  assert.equal(await runChild(process.execPath, ['-e', 'process.exit(0)'], process.env), 0);
  assert.equal(await runChild(process.execPath, ['-e', 'process.exit(7)'], process.env), 7);
});

test('huỷ trước khi bắt đầu không khởi chạy lệnh test', async () => {
  const controller = new AbortController();
  controller.abort('SIGTERM');
  assert.equal(
    await runChild('command-that-must-not-exist', [], process.env, controller.signal),
    143,
  );
});

test(
  'huỷ lượt test chuyển tín hiệu tới tiến trình con và chờ nó kết thúc',
  { timeout: 5000 },
  async () => {
    const directory = mkdtempSync(join(tmpdir(), 'netverse-child-'));
    const ready = join(directory, 'ready');
    const controller = new AbortController();
    const running = runChild(
      process.execPath,
      [
        '-e',
        "require('node:fs').writeFileSync(process.argv[1], 'ready');setInterval(() => {}, 1000)",
        ready,
      ],
      process.env,
      controller.signal,
    );
    try {
      while (!existsSync(ready)) await setTimeout(10);
      controller.abort('SIGTERM');
      assert.equal(await running, 143);
    } finally {
      controller.abort('SIGTERM');
      await running;
      rmSync(directory, { recursive: true, force: true });
    }
  },
);
