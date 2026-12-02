import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { partTriangles } from './coplanar.mjs';
import { checkDataTextures, isLfsPointer, readGlb, readGlbBinary } from './lib.mjs';

const root = new URL('../', import.meta.url);
const dimensions = JSON.parse(readFileSync(new URL('pipeline/landmark-proportions.json', root)));
const content = readFileSync(new URL('exported/landmark-parts.glb', root));

function close(actual, expected, label, tolerance = 0.03) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} / ${expected}`);
}

test('hai LOD dùng chung atlas mặt tiền PNG nhúng và giữ đủ lớp kính', (t) => {
  if (isLfsPointer(content)) return t.skip('Workflow assets tải nội dung Git LFS thật.');
  const gltf = readGlb(content);
  assert.deepEqual(
    checkDataTextures(gltf, readGlbBinary(content), ['facade-index-atlas-landmark']),
    [],
  );
  const decal = gltf.materials.findIndex((material) => material.name === 'decal');
  assert.ok(gltf.materials[decal].pbrMetallicRoughness.baseColorTexture);
  for (const name of ['bundled', 'crescent']) {
    for (const suffix of ['', '_low']) {
      const node = gltf.nodes.find((node) => node.name === `${name}_shaft_a${suffix}`);
      const primitive = gltf.meshes[node.mesh].primitives.find(
        (primitive) => primitive.material === decal,
      );
      assert.ok(primitive?.attributes.TEXCOORD_0 !== undefined, `${name}${suffix}`);
    }
  }
});

test('hai tháp giữ cao độ kiến trúc và đường bao ở cả hai mức chi tiết', (t) => {
  if (isLfsPointer(content)) return t.skip('Tải nội dung Git LFS để kiểm hình học.');
  const gltf = readGlb(content);
  const binary = readGlbBinary(content);
  for (const [name, spec] of [
    ['bundled', dimensions.bundled],
    ['crescent', dimensions.crescent],
  ]) {
    const variants = ['', '_low'].map((suffix) =>
      partTriangles(gltf, binary, `${name}_shaft_a${suffix}`),
    );
    for (const [index, triangles] of variants.entries()) {
      const points = triangles.flat();
      const ys = points.map((point) => point[1]);
      close(Math.min(...ys), 0, `${name}: chân thân ${index}`);
      close(Math.max(...ys) + dimensions.shaftBase, spec.height, `${name}: đỉnh ${index}`);
      const node = gltf.nodes.find((node) => node.name === `${name}_shaft_a${index ? '_low' : ''}`);
      const primitives = gltf.meshes[node.mesh].primitives;
      const materials = primitives.map((primitive) => gltf.materials[primitive.material].name);
      assert.ok(materials.includes('decal') && materials.includes('glow'), name);
      assert.ok(primitives.length <= 3, `${name}: lời gọi vẽ`);
      assert.ok(triangles.length <= (name === 'bundled' ? 13500 : 12200), name);
    }
    assert.ok(variants[1].length < variants[0].length, name);
    assert.ok(variants[1].length <= (name === 'bundled' ? 480 : 420), name);
    const extrema = (triangles, axis) => [
      Math.min(...triangles.flat().map((point) => point[axis])),
      Math.max(...triangles.flat().map((point) => point[axis])),
    ];
    for (const axis of [0, 2]) {
      extrema(variants[0], axis).forEach((value, index) =>
        close(extrema(variants[1], axis)[index], value, `${name}: biên ${axis}/${index}`),
      );
    }
  }
});

test('sàn trực thăng có đường kính và phần nhô đúng số đo công khai, ở cả hai LOD', (t) => {
  if (isLfsPointer(content)) return t.skip('Tải nội dung Git LFS để kiểm hình học.');
  const gltf = readGlb(content);
  const binary = readGlbBinary(content);
  const spec = dimensions.crescent;
  const top = spec.helipadHeight - dimensions.shaftBase;
  const profile = spec.profile.find(([z]) => z === spec.helipadHeight);
  for (const suffix of ['', '_low']) {
    const faces = partTriangles(gltf, binary, `crescent_shaft_a${suffix}`).filter((triangle) =>
      triangle.every((point) => Math.abs(point[1] - top) < 0.001),
    );
    assert.ok(faces.length > 0, suffix);
    const points = faces.flat();
    const xs = points.map((point) => point[0]);
    const zs = points.map((point) => point[2]);
    close(Math.max(...xs) - Math.min(...xs), spec.helipadDiameter, `đường kính X ${suffix}`);
    close(Math.max(...zs) - Math.min(...zs), spec.helipadDiameter, `đường kính Z ${suffix}`);
    close(
      Math.max(...xs) - (profile[1] + profile[3]),
      spec.helipadProjection,
      `phần nhô ${suffix}`,
    );
  }
});
