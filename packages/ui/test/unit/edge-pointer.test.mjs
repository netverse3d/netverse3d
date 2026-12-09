import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edgePosition } from '../../src/edge-pointer.mjs';
import { loadRegistry } from '../../src/registry-file.mjs';
import { loadDemos } from '../support/demos.mjs';

test('mũi tên nằm trên mép khung theo hướng tính từ phía trên, chiều kim đồng hồ', () => {
  assert.deepEqual(edgePosition(0), { x: 50, y: 0 });
  assert.deepEqual(edgePosition(90), { x: 100, y: 50 });
  assert.deepEqual(edgePosition(180), { x: 50, y: 100 });
  assert.deepEqual(edgePosition(270), { x: 0, y: 50 });
  assert.deepEqual(edgePosition(45), { x: 100, y: 0 });
});

test('mũi tên chỉ hướng có nhãn đọc được và xoay theo hướng', async () => {
  const registry = loadRegistry();
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(
    registry,
    registry.components.find((item) => item.id === 'edge-pointer'),
  );
  assert.match(markup, /class="nv-edge-pointer"/);
  assert.match(markup, /role="img" aria-label="[^"]+"/);
  assert.match(markup, /--nv-pointer-turn:\s*90deg/);
});
