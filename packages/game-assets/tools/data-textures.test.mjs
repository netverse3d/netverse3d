import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkDataTextures, isLfsPointer, readGlb, readGlbBinary } from './lib.mjs';

test('ảnh chỉ số không được xuất JPEG hoặc trỏ ra tài nguyên ngoài', () => {
  const name = 'facade-index-atlas';
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const gltf = {
    images: [{ name, mimeType: 'image/png', bufferView: 0 }],
    bufferViews: [{ byteOffset: 0, byteLength: png.length }],
  };
  assert.deepEqual(checkDataTextures(gltf, png, [name]), []);
  gltf.images[0].mimeType = 'image/jpeg';
  assert.match(checkDataTextures(gltf, png, [name]).join(), /lossless PNG/);
  gltf.images[0].bufferView = undefined;
  assert.match(checkDataTextures(gltf, png, [name]).join(), /not embedded/);
  assert.match(checkDataTextures(gltf, png, ['missing']).join(), /missing/);
});

test('atlas mặt tiền thật giữ PNG và dùng cùng ảnh cho primitive gần và xa', (t) => {
  const content = readFileSync(new URL('../exported/tower-parts.glb', import.meta.url));
  if (isLfsPointer(content)) return t.skip('Workflow assets kiểm nội dung LFS thật.');
  const gltf = readGlb(content);
  assert.deepEqual(checkDataTextures(gltf, readGlbBinary(content), ['facade-index-atlas']), []);
  const material = gltf.materials.findIndex((item) => item.name === 'decal');
  assert.ok(gltf.materials[material].pbrMetallicRoughness.baseColorTexture);
  const visit = (node) =>
    (node.mesh !== undefined &&
      gltf.meshes[node.mesh].primitives.some((p) => p.material === material)) ||
    (node.children ?? []).some((index) => visit(gltf.nodes[index]));
  for (const variant of ['a', 'b', 'c']) {
    for (const suffix of ['', '_low']) {
      assert.ok(visit(gltf.nodes.find((node) => node.name === `tower_facade_${variant}${suffix}`)));
    }
  }
});
