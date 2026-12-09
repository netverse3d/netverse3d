import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { boundedLod } from './bounded-lod.mjs';

function tower() {
  const lod = boundedLod(THREE);
  const near = new THREE.Mesh(new THREE.BoxGeometry(40, 260, 40).translate(0, 130, 0));
  const far = new THREE.Mesh(new THREE.BoxGeometry(40, 260, 40).translate(0, 130, 0));
  lod.addLevel(near, 0);
  lod.addLevel(far, 190, 0.05);
  return { lod, near, far };
}

function look(lod, position) {
  const camera = new THREE.PerspectiveCamera();
  camera.position.fromArray(position);
  camera.updateMatrixWorld(true);
  lod.updateMatrixWorld(true);
  lod.update(camera);
}

test('nhìn cận phần trên cao của tháp hiện bản gần dù cách gốc tháp hơn ngưỡng', () => {
  const { lod, near, far } = tower();
  look(lod, [60, 200, 0]);
  assert.equal(near.visible, true);
  assert.equal(far.visible, false);
});

test('đứng xa cả khối tháp thì hiện bản xa', () => {
  const { lod, near, far } = tower();
  look(lod, [400, 120, 0]);
  assert.equal(near.visible, false);
  assert.equal(far.visible, true);
});

test('khoảng cách tính theo hộp bao đã biến đổi khi tháp được dời và xoay', () => {
  const { lod, near, far } = tower();
  lod.position.set(1000, 0, 0);
  lod.rotation.y = Math.PI / 3;
  look(lod, [1060, 200, 0]);
  assert.equal(near.visible, true);
  assert.equal(far.visible, false);
  look(lod, [60, 200, 0]);
  assert.equal(near.visible, false);
  assert.equal(far.visible, true);
});
