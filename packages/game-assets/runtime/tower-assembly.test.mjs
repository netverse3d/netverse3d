import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildTower, disposeTower, towerRenderStats } from './tower-assembly.mjs';
import { MIDRISE_EXAMPLES, towerPlan } from './tower-plan.mjs';

function fixture() {
  const recipe = MIDRISE_EXAMPLES[0];
  const kit = new THREE.Group();
  const geometry = new THREE.BoxGeometry();
  const original = new THREE.MeshBasicMaterial();
  original.name = 'surface';
  const materials = { surface: new THREE.MeshBasicMaterial() };
  const slots = {};
  for (const part of new Set(towerPlan(recipe).map(([part]) => part))) {
    slots[part.slice(0, part.lastIndexOf('_'))] = { lod: { suffix: 'low', distance: 48 } };
    for (const suffix of ['', '_low']) {
      const source = new THREE.Group();
      source.name = part + suffix;
      source.position.set(7, 3, -2);
      const child = new THREE.Mesh(geometry, original);
      child.position.y = 0.25;
      source.add(child);
      kit.add(source);
    }
  }
  const build = (options = {}) =>
    buildTower(THREE, kit, recipe, materials, {
      slots,
      mergeGeometries,
      ...options,
    });
  return { recipe, kit, geometry, materials, slots, build };
}

test('lắp đủ module bằng instance và phần gộp, giữ gốc toà và biến đổi lưới con', () => {
  const { build, recipe } = fixture();
  const tower = build({ lod: 'near' });
  assert.deepEqual(tower.position.toArray(), recipe.origin);
  assert.equal(tower.autoUpdate, false);
  const stats = towerRenderStats(tower);
  assert.equal(stats.triangles, towerPlan(recipe).length * 12);
  assert.ok(stats.calls < towerPlan(recipe).length);
  const instance = tower.levels[0].object.children.find((mesh) => mesh.isInstancedMesh);
  const first = new THREE.Matrix4();
  instance.getMatrixAt(0, first);
  const placement = towerPlan({ ...recipe, origin: [0, 0, 0] }).find(([part]) =>
    /^tower_(apartment|corner)_/.test(part),
  );
  assert.equal(first.elements[13], placement[1][1] + 0.25);
  disposeTower(tower);
});

test('LOD đổi ở khoảng cách đã khai, có vùng đệm và chỉ tính mesh đang hiện', () => {
  const { build } = fixture();
  const tower = build();
  tower.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera();
  const bounds = new THREE.Box3().setFromObject(tower.levels[0].object);
  const centre = bounds.getCenter(new THREE.Vector3());
  const move = (distance) => {
    camera.position.set(centre.x, centre.y, bounds.max.z + distance);
    camera.updateMatrixWorld(true);
    tower.update(camera);
  };
  move(10);
  assert.equal(tower.levels[0].object.visible, true);
  move(49);
  assert.equal(tower.levels[1].object.visible, true);
  move(47);
  assert.equal(tower.levels[1].object.visible, true);
  move(44);
  assert.equal(tower.levels[0].object.visible, true);
  assert.deepEqual(towerRenderStats(tower), towerRenderStats(tower.levels[0].object));
  camera.position.set(centre.x, bounds.max.y + 1, centre.z);
  camera.updateMatrixWorld(true);
  tower.update(camera);
  assert.equal(tower.getCurrentLevel(), 0);
  disposeTower(tower);
});

test('giải phóng bản gộp và instance, giữ hình học nguồn và vật liệu dùng chung', () => {
  const { build, geometry, materials } = fixture();
  let sourceDisposed = 0;
  let materialDisposed = 0;
  let ownedDisposed = 0;
  geometry.addEventListener('dispose', () => sourceDisposed++);
  materials.surface.addEventListener('dispose', () => materialDisposed++);
  const tower = build();
  tower.traverse((mesh) => {
    if (mesh.userData.towerOwnedGeometry)
      mesh.geometry.addEventListener('dispose', () => ownedDisposed++);
  });
  disposeTower(tower);
  assert.equal(ownedDisposed, 2);
  assert.equal(sourceDisposed, 0);
  assert.equal(materialDisposed, 0);
  assert.equal(tower.children.length, 0);
});

test('từ chối LOD lạ, module thiếu và thiếu vật liệu thay vì âm thầm bỏ hình', () => {
  const { build, kit, materials } = fixture();
  assert.throws(() => build({ lod: 'wrong' }));
  delete materials.surface;
  assert.throws(() => build(), /Missing tower material/);
  kit.clear();
  assert.throws(() => build(), /kit has no part/);
});
