import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { WATER_LOOK, createWaterLook, isWaterPart } from './water-look.mjs';

function mesh(name, material) {
  const object = new THREE.Mesh(new THREE.PlaneGeometry(), material);
  object.name = name;
  return object;
}

test('chỉ water_a nhận bề mặt nước phản chiếu', () => {
  const shared = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
  const water = mesh('water_a', shared);
  const quay = mesh('quay_a', shared);
  const waterLook = createWaterLook(THREE, water);
  const quayLook = createWaterLook(THREE, quay);

  assert.equal(isWaterPart(water), true);
  assert.equal(isWaterPart(quay), false);
  assert.notEqual(water.material, shared);
  assert.equal(quay.material, shared);
  assert.equal(water.material.roughness, WATER_LOOK.roughness);
  assert.equal(water.material.metalness, WATER_LOOK.metalness);
  assert.equal(water.material.envMapIntensity, WATER_LOOK.environmentIntensity);
  assert.ok(water.material.color.equals(new THREE.Color(WATER_LOOK.tint)));

  waterLook.dispose();
  quayLook.dispose();
  water.geometry.dispose();
  quay.geometry.dispose();
  shared.dispose();
});

test('bộ điều khiển giải phóng mọi vật liệu nước đã tạo', () => {
  const shared = new THREE.MeshStandardMaterial();
  const root = new THREE.Group();
  root.name = 'water_a';
  root.add(mesh('surface', shared), mesh('ripples', shared));
  const look = createWaterLook(THREE, root);
  let disposed = 0;
  for (const child of root.children) child.material.addEventListener('dispose', () => disposed++);
  look.dispose();
  assert.equal(disposed, 2);
  for (const child of root.children) child.geometry.dispose();
  shared.dispose();
});
