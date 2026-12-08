import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TOWER_EXAMPLES, towerPlan } from '../runtime/tower-plan.mjs';
import { buildTower, disposeTower } from '../runtime/tower-assembly.mjs';
import { partTriangles } from './coplanar.mjs';
import { isLfsPointer, readGlb, readGlbBinary } from './lib.mjs';

function fixture(bytes, recipe) {
  const config = JSON.parse(readFileSync(new URL('../assets.config.json', import.meta.url)));
  const slots = config.kits.find(({ file }) => file === 'tower-parts.glb').slots;
  const gltf = readGlb(bytes);
  const binary = readGlbBinary(bytes);
  const scene = new THREE.Group();
  const surface = new THREE.MeshBasicMaterial();
  surface.name = 'surface';
  for (const part of new Set(towerPlan(recipe).map(([name]) => name))) {
    for (const suffix of ['', '_low']) {
      const name = part + suffix;
      const positions = partTriangles(gltf, binary, name).flat(2);
      assert.ok(positions.length > 0, name);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const mesh = new THREE.Mesh(geometry, surface);
      mesh.name = name;
      scene.add(mesh);
    }
  }
  const build = (lod) =>
    buildTower(THREE, scene, recipe, { surface }, { slots, mergeGeometries, lod });
  const dispose = () => {
    scene.traverse((object) => object.geometry?.dispose());
    surface.dispose();
  };
  return { build, dispose };
}

function hits(model, from, direction) {
  const ray = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...direction));
  return ray.intersectObject(model.levels[model.getCurrentLevel()].object, true);
}

test('ba công trình thật có bốn mặt ngoài ở từng tầng, mái phủ footprint và bounds đúng 4 m', (t) => {
  const bytes = readFileSync(new URL('../exported/tower-parts.glb', import.meta.url));
  if (isLfsPointer(bytes)) return t.skip('Tải Git LFS để kiểm mặt và mái công trình thật.');
  for (const [index, recipe] of TOWER_EXAMPLES.entries()) {
    const { build, dispose } = fixture(bytes, recipe);
    try {
      for (const lod of ['near', 'far']) {
        const model = build(lod);
        try {
          model.updateMatrixWorld(true);
          const bounds = new THREE.Box3().setFromObject(model);
          assert.ok(Math.abs(bounds.min.x + 2) < 0.01);
          assert.ok(Math.abs(bounds.min.z + 2) < 0.01);
          assert.ok(Math.abs(bounds.max.x - (recipe.podium.width * 4 - 2)) < 0.01);
          assert.ok(Math.abs(bounds.max.z - (recipe.podium.depth * 4 - 2)) < 0.01);
          const roofHeight =
            Math.max(...recipe.towers.map(({ floors }) => floors + recipe.podium.floors)) * 4;
          assert.ok(bounds.max.y > roofHeight && bounds.max.y <= roofHeight + 4);
          for (const volume of [
            { x: 0, z: 0, ...recipe.podium, base: 0 },
            ...recipe.towers.map((tower) => ({ ...tower, base: recipe.podium.floors })),
          ]) {
            const x = volume.x * 4;
            const z = volume.z * 4;
            const centreX = x + Math.floor((volume.width - 1) / 2) * 4;
            const centreZ = z + Math.floor((volume.depth - 1) / 2) * 4;
            for (let floor = 0; floor < volume.floors; floor++) {
              const y = (floor + volume.base) * 4 + 2;
              for (const [from, direction] of [
                [
                  [centreX, y, z - 4],
                  [0, 0, 1],
                ],
                [
                  [centreX, y, z + volume.depth * 4],
                  [0, 0, -1],
                ],
                [
                  [x - 4, y, centreZ],
                  [1, 0, 0],
                ],
                [
                  [x + volume.width * 4, y, centreZ],
                  [-1, 0, 0],
                ],
              ]) {
                const hit = hits(model, from, direction)[0];
                assert.ok(
                  hit && hit.distance < 4,
                  `${index}/${lod}/${floor}: thiếu mặt từ ${from}`,
                );
              }
              for (let column = 0; column < volume.width - 1; column++) {
                for (const offset of [-0.001, 0.001]) {
                  for (const [from, direction] of [
                    [
                      [x + column * 4 + 2 + offset, y, z - 4],
                      [0, 0, 1],
                    ],
                    [
                      [x + column * 4 + 2 + offset, y, z + volume.depth * 4],
                      [0, 0, -1],
                    ],
                  ]) {
                    const hit = hits(model, from, direction)[0];
                    assert.ok(
                      hit && hit.distance < 4,
                      `${index}/${lod}/${floor}: hở mối nối từ ${from}`,
                    );
                  }
                }
              }
              for (let column = 0; column < volume.depth - 1; column++) {
                for (const offset of [-0.001, 0.001]) {
                  for (const [from, direction] of [
                    [
                      [x - 4, y, z + column * 4 + 2 + offset],
                      [1, 0, 0],
                    ],
                    [
                      [x + volume.width * 4, y, z + column * 4 + 2 + offset],
                      [-1, 0, 0],
                    ],
                  ]) {
                    const hit = hits(model, from, direction)[0];
                    assert.ok(
                      hit && hit.distance < 4,
                      `${index}/${lod}/${floor}: hở mối nối từ ${from}`,
                    );
                  }
                }
              }
            }
          }
          for (let x = 0; x < recipe.podium.width; x++) {
            for (let z = 0; z < recipe.podium.depth; z++) {
              for (const [dx, dz] of [
                [0.4, 0.4],
                [1.999, 0.4],
                [2.001, 0.4],
                [0.4, 1.999],
                [0.4, 2.001],
              ]) {
                const sampleX = x * 4 + dx;
                const sampleZ = z * 4 + dz;
                const cellX = Math.floor((sampleX + 2) / 4);
                const cellZ = Math.floor((sampleZ + 2) / 4);
                if (cellX >= recipe.podium.width || cellZ >= recipe.podium.depth) continue;
                const tower = recipe.towers.find(
                  (tower) =>
                    cellX >= tower.x &&
                    cellX < tower.x + tower.width &&
                    cellZ >= tower.z &&
                    cellZ < tower.z + tower.depth,
                );
                const height = (recipe.podium.floors + (tower?.floors ?? 0)) * 4;
                const hit = hits(model, [sampleX, roofHeight + 8, sampleZ], [0, -1, 0])[0];
                assert.ok(
                  hit && hit.point.y >= height && hit.point.y <= height + 4,
                  `${index}/${lod}: thiếu mái ô ${x},${z}`,
                );
              }
            }
          }
        } finally {
          disposeTower(model);
        }
      }
    } finally {
      dispose();
    }
  }
});
