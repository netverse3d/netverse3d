import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { AVATAR_SHOTS, frameAvatar, matteFromBackdrops } from './avatar-studio.mjs';

const BODY = new THREE.Box3(new THREE.Vector3(-0.32, 0, -0.18), new THREE.Vector3(0.36, 1.62, 0.2));

function corners(box, turn = 0) {
  const axis = box.getCenter(new THREE.Vector3());
  const points = [];
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) {
        const point = new THREE.Vector3(x - axis.x, y, z - axis.z);
        point.applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
        points.push(point.add(new THREE.Vector3(axis.x, 0, axis.z)));
      }
  return points;
}

function onScreen(camera, points) {
  return points.map((point) => point.clone().project(camera));
}

test('toàn thân: cả hộp bao nằm trong khung, chừa khoảng trên đúng tỉ lệ, nhân vật chiếm phần lớn chiều cao', () => {
  const preset = AVATAR_SHOTS['full-body'];
  const camera = frameAvatar(THREE, BODY, preset);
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
  const camera = frameAvatar(THREE, BODY, AVATAR_SHOTS.portrait);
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
  const camera = frameAvatar(THREE, BODY, preset);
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
  assert.throws(() => frameAvatar(THREE, new THREE.Box3(), AVATAR_SHOTS['full-body']), RangeError);
});

const pixel = (...values) => new Uint8ClampedArray(values);

test('điểm ảnh nền đổi hẳn từ đen sang trắng thì ra trong suốt', () => {
  assert.deepEqual(
    [...matteFromBackdrops(pixel(0, 0, 0, 255), pixel(255, 255, 255, 255))],
    [0, 0, 0, 0],
  );
});

test('điểm ảnh nhân vật giống nhau trên hai nền thì giữ nguyên màu, đặc hoàn toàn', () => {
  assert.deepEqual(
    [...matteFromBackdrops(pixel(180, 120, 90, 255), pixel(180, 120, 90, 255))],
    [180, 120, 90, 255],
  );
});

test('mép mờ một nửa lấy lại màu gốc và độ trong suốt một nửa', () => {
  const [red, green, blue, alpha] = matteFromBackdrops(
    pixel(100, 50, 25, 255),
    pixel(228, 178, 153, 255),
  );
  assert.ok(Math.abs(alpha - 127) <= 1, `alpha ${alpha}`);
  assert.ok(Math.abs(red - 200) <= 2 && Math.abs(green - 100) <= 2 && Math.abs(blue - 50) <= 2);
});

test('hai ảnh khác cỡ thì báo lỗi', () => {
  assert.throws(
    () => matteFromBackdrops(pixel(0, 0, 0, 255), pixel(0, 0, 0, 255, 0, 0, 0, 255)),
    RangeError,
  );
});
