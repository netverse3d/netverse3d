import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { HOUSE_EXAMPLE_BLOCK, housePlan } from '../runtime/house-plan.mjs';
import { STOREY_HEIGHT } from '../runtime/street-grid.mjs';
import { partTriangles, placeTriangles } from './coplanar.mjs';
import { isLfsPointer, readGlb, readGlbBinary } from './lib.mjs';
import { measureHouses } from './measure-houses.mjs';

const root = new URL('../', import.meta.url);
const config = JSON.parse(readFileSync(new URL('assets.config.json', root), 'utf8'));
const content = ['street-parts', 'house-shell'].every(
  (name) => !isLfsPointer(readFileSync(new URL(`exported/${name}.glb`, root))),
);

function geometry(block, lot = null) {
  const kits = new Map();
  return housePlan(block)
    .filter((item) => lot === null || item.lot === lot)
    .flatMap(({ kit, part, position, yaw }) => {
      if (!kits.has(kit)) {
        const buffer = readFileSync(new URL(`exported/${kit}.glb`, root));
        kits.set(kit, { gltf: readGlb(buffer), bin: readGlbBinary(buffer) });
      }
      const { gltf, bin } = kits.get(kit);
      const triangles = partTriangles(gltf, bin, part);
      assert.ok(triangles.length, `Missing model geometry: ${kit}/${part}`);
      return placeTriangles(triangles, position, yaw).map((points) =>
        points.map((point) => new THREE.Vector3(...point)),
      );
    });
}

function hit(triangles, origin, direction) {
  const ray = new THREE.Ray(new THREE.Vector3(...origin), new THREE.Vector3(...direction));
  const point = new THREE.Vector3();
  let nearest = Infinity;
  for (const triangle of triangles)
    if (ray.intersectTriangle(...triangle, true, point))
      nearest = Math.min(nearest, point.distanceTo(ray.origin));
  return nearest;
}

test('vỏ nhà đăng ký thư viện và kế thừa trần module tầng/mái đã có', () => {
  const shell = config.kits.find((kit) => kit.file === 'house-shell.glb');
  const street = config.kits.find((kit) => kit.file === 'street-parts.glb');
  assert.equal(shell.slots.house_body.maxTriangles, street.slots.storey.maxTriangles);
  assert.equal(shell.slots.house_roof.maxTriangles, street.slots.roof.maxTriangles);
  const sections = JSON.parse(readFileSync(new URL('library/shared/sections.json', root), 'utf8'));
  assert.ok(sections.find((section) => section.id === 'street').kits.includes(shell.file));
});

test(
  'GLB thật của dãy ba nhà không có mặt trùng cùng hướng giữa các module',
  { skip: !content },
  () => {
    const measurements = measureHouses();
    assert.deepEqual(measurements.overlaps, []);
    assert.equal(measurements.buildings.length, 3);
    assert.ok(measurements.triangles > 0);
    assert.ok(measurements.callsAfterInstancing < measurements.callsBeforeInstancing);
  },
);

test(
  'nhà đứng riêng kín các mặt ngoài và mái ở bốn hướng, từ 1 đến 3 tầng',
  { skip: !content },
  () => {
    for (const facing of ['south', 'north', 'east', 'west'])
      for (const floors of [1, 2, 3])
        for (const roof of ['a', 'b']) {
          const block = {
            cells: [2, 2],
            lots: [
              {
                id: 'one',
                cell: [0, 0],
                facing,
                storeys: Array.from({ length: floors - 1 }, () => 'a'),
                roof,
              },
            ],
          };
          const triangles = geometry(block);
          for (let level = 0; level < floors; level++)
            for (const offset of [-3, 0, 3]) {
              const y = (level + 0.5) * STOREY_HEIGHT;
              for (const [origin, direction] of [
                [
                  [-12, y, offset],
                  [1, 0, 0],
                ],
                [
                  [12, y, offset],
                  [-1, 0, 0],
                ],
                [
                  [offset, y, -12],
                  [0, 0, 1],
                ],
                [
                  [offset, y, 12],
                  [0, 0, -1],
                ],
              ])
                assert.ok(
                  hit(triangles, origin, direction) <= 8.001,
                  `${facing}/${floors}: missing exterior at ${origin}`,
                );
            }
          for (const x of [-3, 0, 3])
            for (const z of [-3, 0, 3])
              assert.ok(
                hit(triangles, [x, floors * STOREY_HEIGHT + 5, z], [0, -1, 0]) < 5,
                'Missing roof coverage',
              );
        }
  },
);

test('căn góc xoay riêng về west không chồng mặt với nhà giữa', { skip: !content }, () => {
  const block = structuredClone(HOUSE_EXAMPLE_BLOCK);
  block.lots.at(-1).facing = 'west';
  const measurements = measureHouses(block);
  assert.deepEqual(measurements.overlaps, []);
  const triangles = geometry(block);
  for (const z of [-5.9, 1.9])
    assert.ok(hit(triangles, [2.1, 1.9, z < 0 ? -12 : 8], [0, 0, z < 0 ? 1 : -1]) < 6.01);
  for (const x of [2.1, 4, 9.9]) assert.ok(hit(triangles, [x, 8, -2], [0, -1, 0]) < 4.2);
});

test(
  'căn góc khác hướng, số tầng và mái không xuyên mối giáp với nhà giữa',
  { skip: !content },
  () => {
    for (const facing of ['south', 'north', 'east', 'west'])
      for (const floors of [1, 2, 3])
        for (const roof of ['a', 'b']) {
          const block = structuredClone(HOUSE_EXAMPLE_BLOCK);
          const corner = block.lots.at(-1);
          corner.facing = facing;
          corner.storeys = Array(floors - 1).fill('a');
          corner.roof = roof;
          assert.deepEqual(measureHouses(block).overlaps, [], `${facing}/${floors}/${roof}`);
          const triangles = geometry(block, 'corner');
          for (const z of [-5.9, 1.9])
            assert.ok(
              hit(
                triangles,
                [2.1, (floors - 0.5) * STOREY_HEIGHT, z < 0 ? -12 : 8],
                [0, 0, z < 0 ? 1 : -1],
              ) < 6.01,
              `${facing}/${floors}/${roof}: missing joined exterior`,
            );
          for (const x of [2.1, 4, 9.9])
            assert.ok(
              hit(triangles, [x, floors * STOREY_HEIGHT + 5, -2], [0, -1, 0]) < 5,
              `${facing}/${floors}/${roof}: missing joined roof`,
            );
          if (facing === 'west' && floors === 3)
            assert.ok(hit(triangles, [-20, 9.5, -2], [1, 0, 0]) < 22.01);
        }
  },
);

test('hông nhô cao hơn nhà bên vẫn chắn ray ở dãy nhà khác tầng', { skip: !content }, () => {
  const triangles = geometry(HOUSE_EXAMPLE_BLOCK);
  assert.ok(hit(triangles, [-20, 1.9, -2], [1, 0, 0]) < 7);
  assert.ok(hit(triangles, [16, 1.9, -2], [-1, 0, 0]) < 7);
  assert.ok(hit(triangles, [16, 9.5, -2], [-1, 0, 0]) < 23);
  assert.ok(hit(triangles, [16, 5.7, -2], [-1, 0, 0]) < 15);
});
