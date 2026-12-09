import assert from 'node:assert/strict';
import { test } from 'node:test';
import { screenBearing } from '../../../src/scene/find-marker.ts';

test('người trong khung hình thì không cần mũi tên', () => {
  assert.equal(screenBearing({ x: 0.2, y: -0.5, z: 0.5 }), null);
});

test('người ngoài mép phải, trên, trái, dưới cho hướng theo chiều kim đồng hồ từ phía trên', () => {
  assert.equal(screenBearing({ x: 2, y: 0, z: 0.5 }), 90);
  assert.equal(screenBearing({ x: 0, y: 3, z: 0.5 }), 0);
  assert.equal(screenBearing({ x: -2, y: 0, z: 0.5 }), 270);
  assert.equal(screenBearing({ x: 0, y: -2, z: 0.5 }), 180);
});

test('người sau lưng máy quay thì mũi tên chỉ ngược lại phía chiếu', () => {
  assert.equal(screenBearing({ x: 0.3, y: 0, z: 1.5 }), 270);
});
