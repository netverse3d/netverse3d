import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { partTriangles } from './coplanar.mjs';
import { isLfsPointer, readGlb, readGlbBinary } from './lib.mjs';

test('module chung cư và văn phòng cùng bộ tháp, mỗi bản nhẹ giảm tam giác thật', (t) => {
  const root = new URL('../', import.meta.url);
  const config = JSON.parse(readFileSync(new URL('assets.config.json', root)));
  assert.ok(!config.kits.some(({ file }) => file === 'midrise-parts.glb'));
  const kit = config.kits.find(({ file }) => file === 'tower-parts.glb');
  const content = readFileSync(new URL('exported/tower-parts.glb', root));
  if (isLfsPointer(content)) return t.skip('Tải nội dung Git LFS để kiểm hình học.');
  const gltf = readGlb(content);
  const binary = readGlbBinary(content);
  for (const slot of ['tower_apartment', 'tower_office', 'tower_garage', 'tower_housing_roof']) {
    const spec = kit.slots[slot];
    for (const variant of spec.variants) {
      const name = `${slot}_${variant}`;
      const full = partTriangles(gltf, binary, name).length;
      const low = partTriangles(gltf, binary, `${name}_${spec.lod.suffix}`).length;
      assert.ok(full > low && low > 0, `${name}: ${full} -> ${low}`);
      assert.ok(full <= spec.maxTriangles, name);
      assert.ok(low <= spec.lod.maxTriangles, `${name}_low`);
      for (const part of [name, `${name}_${spec.lod.suffix}`]) {
        const volume = partTriangles(gltf, binary, part).reduce(
          (sum, [a, b, c]) =>
            sum +
            (a[0] * (b[1] * c[2] - b[2] * c[1]) +
              a[1] * (b[2] * c[0] - b[0] * c[2]) +
              a[2] * (b[0] * c[1] - b[1] * c[0])) /
              6,
          0,
        );
        assert.ok(volume > 0, `${part}: inverted faces after coordinate conversion`);
      }
    }
  }
});
