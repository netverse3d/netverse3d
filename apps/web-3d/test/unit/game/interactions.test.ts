import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FloorPoint } from '@netverse/game-shared/movement';
import { nearbyActionOf, nearestAction, type ActionPoint } from '../../../src/game/interactions.ts';
import { USE_KEY } from '../../../src/game/input.ts';

function point(
  target: string,
  anchor: FloorPoint,
  overrides: Partial<ActionPoint> = {},
): ActionPoint {
  return {
    id: `seat:${target}`,
    target,
    label: 'sit',
    key: USE_KEY,
    enabled: true,
    anchor,
    reaches: () => true,
    ...overrides,
  };
}

test('hai vật cùng trong tầm thì chọn vật gần hơn', () => {
  const near = point('seat-2', { x: 1, z: 0 });
  const far = point('seat-1', { x: 3, z: 0 });
  assert.equal(nearestAction({ x: 0, z: 0 }, [far, near])?.target, 'seat-2');
});

test('hai vật cách đều thì chọn theo thứ tự tên để kết quả không nhảy', () => {
  const tenth = point('seat-10', { x: 1, z: 0 });
  const second = point('seat-2', { x: -1, z: 0 });
  assert.equal(nearestAction({ x: 0, z: 0 }, [tenth, second])?.target, 'seat-2');
  assert.equal(nearestAction({ x: 0, z: 0 }, [second, tenth])?.target, 'seat-2');
});

test('không vật nào trong tầm thì không có hành động', () => {
  const away = point('seat-1', { x: 1, z: 0 }, { reaches: () => false });
  assert.equal(nearestAction({ x: 0, z: 0 }, [away]), null);
  assert.equal(nearestAction({ x: 0, z: 0 }, []), null);
});

test('vật đang tắt hành động thì bỏ qua dù gần hơn', () => {
  const taken = point('seat-1', { x: 0.5, z: 0 }, { enabled: false });
  const free = point('seat-2', { x: 2, z: 0 });
  assert.equal(nearestAction({ x: 0, z: 0 }, [taken, free])?.target, 'seat-2');
});

test('hành động gửi lên giao diện chỉ mang mã, đích, nhãn và phím', () => {
  assert.deepEqual(nearbyActionOf(point('seat-3', { x: 0, z: 0 })), {
    id: 'seat:seat-3',
    target: 'seat-3',
    label: 'sit',
    key: USE_KEY,
  });
  assert.equal(nearbyActionOf(null), null);
});
