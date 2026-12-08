import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createContactShadow } from './contact-shadow.mjs';

test('bóng dùng hình học đã đăng ký và giải phóng bản sao mà không huỷ nguồn', () => {
  const source = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  mesh.name = 'contact_shadow_a';
  source.add(mesh);
  const shadow = createContactShadow(THREE, source, { width: 2, depth: 3 });
  assert.notEqual(shadow.geometry, mesh.geometry);
  assert.deepEqual(shadow.scale.toArray(), [2, 1, 3]);
  assert.equal(shadow.material.transparent, true);
  assert.equal(shadow.material.depthWrite, false);
  assert.equal(shadow.material.uniforms.opacity.value, 0.6);
  let disposed = false;
  mesh.geometry.addEventListener('dispose', () => {
    disposed = true;
  });
  shadow.geometry.dispose();
  shadow.material.dispose();
  assert.equal(disposed, false);
});

test('từ chối asset không chứa bóng được đăng ký', () => {
  assert.throws(() => createContactShadow(THREE, new THREE.Group()), /contact_shadow_a/);
});
