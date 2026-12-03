import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { isLfsPointer } from '../tools/lib.mjs';
import { createDepthContact } from './depth-contact.mjs';

function fixture() {
  const scene = new THREE.Scene();
  const caster = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshBasicMaterial());
  caster.position.y = 1;
  const reference = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const kit = new THREE.Group();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  quad.name = 'contact_shadow_a';
  kit.add(quad);
  scene.add(caster, reference);
  const renderer = {
    current: null,
    calls: [],
    getActiveCubeFace() {
      return 3;
    },
    getActiveMipmapLevel() {
      return 2;
    },
    getRenderTarget() {
      return this.current;
    },
    setRenderTarget(target, face, level) {
      this.current = target;
      this.face = face;
      this.level = level;
    },
    clear() {},
    render(currentScene, camera) {
      this.calls.push({
        override: currentScene.overrideMaterial,
        camera,
        referenceVisible: reference.visible,
      });
    },
  };
  return { scene, caster, reference, kit, renderer };
}

test('dựng ảnh chiều sâu từ trên và khôi phục trạng thái cảnh sau lượt đo', () => {
  const { scene, caster, reference, kit, renderer } = fixture();
  const originalTarget = { name: 'previous target' };
  renderer.current = originalTarget;
  reference.visible = false;
  const original = new THREE.MeshBasicMaterial();
  scene.overrideMaterial = original;
  const pass = createDepthContact(THREE, { scene, caster, kit, renderer });
  scene.add(pass.shadow);
  pass.update();
  assert.equal(renderer.calls.length, 1);
  assert.equal(renderer.calls[0].referenceVisible, false);
  assert.equal(renderer.calls[0].override.isMeshDepthMaterial, true);
  assert.equal(renderer.calls[0].camera.isOrthographicCamera, true);
  assert.equal(scene.overrideMaterial, original);
  assert.equal(reference.visible, false);
  assert.equal(pass.shadow.visible, true);
  assert.equal(renderer.current, originalTarget);
  assert.equal(renderer.face, 3);
  assert.equal(renderer.level, 2);
  assert.ok(pass.shadow.material.uniforms.depthMap.value.isDepthTexture);
  pass.dispose();
});

test('camera chiều sâu đặt ở mặt đất nhìn lên, chỉ ghi phần vật nằm trong độ cao mờ dần', () => {
  const { scene, caster, kit, renderer } = fixture();
  const pass = createDepthContact(THREE, { scene, caster, kit, renderer, fadeHeight: 0.4 });
  pass.update();
  const { camera } = pass;
  const direction = camera.getWorldDirection(new THREE.Vector3());
  assert.equal(camera.position.y, 0);
  assert.ok(direction.y > 0.999);
  assert.equal(camera.near, 0);
  assert.equal(camera.far, 0.4);
  assert.ok(pass.shadow.position.y > camera.position.y);
  pass.dispose();
});

test('khôi phục đối tượng và render target ngay cả khi lượt dựng thất bại', () => {
  const { scene, caster, reference, kit, renderer } = fixture();
  const pass = createDepthContact(THREE, { scene, caster, kit, renderer });
  scene.add(pass.shadow);
  renderer.render = () => {
    throw new Error('render failed');
  };
  assert.throws(() => pass.update(), /render failed/);
  assert.equal(reference.visible, true);
  assert.equal(pass.shadow.visible, true);
  assert.equal(scene.overrideMaterial, null);
  assert.equal(renderer.current, null);
  pass.dispose();
});

test('mỗi góc tấm bóng thật lấy đúng điểm ảnh chiều sâu nằm ngay dưới nó', async (context) => {
  const buffer = readFileSync(new URL('../exported/contact-shadow.glb', import.meta.url));
  if (isLfsPointer(buffer)) return context.skip('contact-shadow.glb chưa tải nội dung LFS');
  const bytes = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  const gltf = await new GLTFLoader().parseAsync(bytes, '');
  const { scene, caster, renderer } = fixture();
  caster.position.set(3, 1, -2);
  const pass = createDepthContact(THREE, { scene, caster, kit: gltf.scene, renderer });
  scene.add(pass.shadow);
  pass.update();
  pass.camera.updateMatrixWorld();
  pass.shadow.updateWorldMatrix(true, false);
  const { position, uv } = pass.shadow.geometry.attributes;
  for (let index = 0; index < position.count; index += 1) {
    const projected = new THREE.Vector3()
      .fromBufferAttribute(position, index)
      .applyMatrix4(pass.shadow.matrixWorld)
      .project(pass.camera);
    assert.ok(Math.abs((projected.x + 1) / 2 - uv.getX(index)) < 1e-6);
    assert.ok(Math.abs((projected.y + 1) / 2 - uv.getY(index)) < 1e-6);
  }
  pass.dispose();
});
