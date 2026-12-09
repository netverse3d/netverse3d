import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { AVATAR_SHOTS, frameAvatar } from '../../../src/scene/avatar-framing.ts';

const BODY = new THREE.Box3(new THREE.Vector3(-0.32, 0, -0.18), new THREE.Vector3(0.36, 1.62, 0.2));

function corners(box: THREE.Box3, turn = 0): THREE.Vector3[] {
  const axis = box.getCenter(new THREE.Vector3());
  const points: THREE.Vector3[] = [];
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) {
        const point = new THREE.Vector3(x - axis.x, y, z - axis.z);
        point.applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
        points.push(point.add(new THREE.Vector3(axis.x, 0, axis.z)));
      }
  return points;
}

function onScreen(camera: THREE.Camera, points: THREE.Vector3[]) {
  return points.map((point) => point.clone().project(camera));
}

test('toàn thân: cả hộp bao nằm trong khung, chừa khoảng trên đúng tỉ lệ, nhân vật chiếm phần lớn chiều cao', () => {
  const preset = AVATAR_SHOTS['full-body'];
  const camera = frameAvatar(BODY, preset);
  const projected = onScreen(camera, corners(BODY));
  for (const point of projected) {
    assert.ok(
      Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1,
      `ra ngoài khung: ${point.x}, ${point.y}`,
    );
  }
  const top = Math.max(...projected.map((point) => point.y));
  const bottom = Math.min(...projected.map((point) => point.y));
  assert.ok(Math.abs((1 - top) / 2 - preset.headroom) < 0.01, `khoảng trên ${(1 - top) / 2}`);
  assert.ok(Math.abs((top - bottom) / 2 - preset.occupancy) < 0.02, `chiếm ${(top - bottom) / 2}`);
  assert.ok(
    Math.abs(camera.right - camera.left - (camera.top - camera.bottom) * preset.aspect) < 1e-9,
  );
});

test('chân dung: đầu và vai nằm trọn trong khung, chân nằm ngoài khung', () => {
  const camera = frameAvatar(BODY, AVATAR_SHOTS.portrait);
  const head = new THREE.Box3(
    new THREE.Vector3(BODY.min.x, BODY.min.y + (BODY.max.y - BODY.min.y) * 0.5, BODY.min.z),
    BODY.max.clone(),
  );
  for (const point of onScreen(camera, corners(head))) {
    assert.ok(Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1, `đầu ra ngoài khung: ${point.y}`);
  }
  const feet = new THREE.Vector3(0, 0, 0).project(camera);
  assert.ok(feet.y < -1, 'chân dung không gồm bàn chân');
});

test('vòng xoay: một khung cố định giữ trọn nhân vật ở mọi góc xoay, chừa chỗ cho bệ phía dưới', () => {
  const preset = AVATAR_SHOTS.turntable;
  const camera = frameAvatar(BODY, preset);
  for (let step = 0; step < 24; step += 1) {
    for (const point of onScreen(camera, corners(BODY, (step / 24) * Math.PI * 2))) {
      assert.ok(
        Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1,
        `góc ${step * 15}° ra ngoài khung`,
      );
    }
  }
  const feet = new THREE.Vector3(0, 0, 0).project(camera);
  assert.ok((feet.y + 1) / 2 > preset.headroom, 'dưới chân còn chỗ cho bệ');
});

test('hộp bao rỗng thì không dựng được khung', () => {
  assert.throws(() => frameAvatar(new THREE.Box3(), AVATAR_SHOTS['full-body']), RangeError);
});
