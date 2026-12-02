import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { isLfsPointer, readGlb } from './lib.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

function triangleCount(gltf, mesh) {
  return mesh.primitives.reduce(
    (total, primitive) =>
      total + gltf.accessors[primitive.indices ?? primitive.attributes.POSITION].count / 3,
    0,
  );
}

function meshesUnder(gltf, name) {
  const rootIndex = gltf.nodes.findIndex((node) => node.name === name);
  assert.notEqual(rootIndex, -1, name);
  const meshes = [];
  function visit(index) {
    const node = gltf.nodes[index];
    if (node.mesh !== undefined)
      meshes.push([node.name, triangleCount(gltf, gltf.meshes[node.mesh])]);
    for (const child of node.children ?? []) visit(child);
  }
  visit(rootIndex);
  return meshes;
}

test('bánh xe xe cộ đủ tròn hơn nhưng cả mẫu vẫn dưới trần tam giác', (context) => {
  const content = readFileSync(join(root, 'exported/vehicle-parts.glb'));
  if (isLfsPointer(content)) return context.skip('Tải nội dung Git LFS để kiểm hình học.');
  const gltf = readGlb(content);
  const limits = { motorbike_a: 1800, motorbike_b: 1800, car_a: 3000, car_b: 3000 };
  for (const [vehicle, limit] of Object.entries(limits)) {
    const meshes = meshesUnder(gltf, vehicle);
    assert.ok(meshes.reduce((total, [, triangles]) => total + triangles, 0) <= limit, vehicle);
    for (const [name, triangles] of meshes.filter(([name]) => name.includes('_wheel_'))) {
      assert.ok(triangles >= 320, `${name}: ${triangles}`);
    }
  }
});
