import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MIDRISE_EXAMPLES, towerPlan } from './tower-plan.mjs';
import { towerBatches, towerBatchStats } from './tower-assembly.mjs';
import { towerPrimitives } from '../tools/tower-metrics.mjs';
import { isLfsPointer, readGlb } from '../tools/lib.mjs';

test('ba toà thật nằm trong trần 25.000/5.000 tam giác và 12 lần vẽ mỗi toà', (t) => {
  const bytes = readFileSync(new URL('../exported/tower-parts.glb', import.meta.url));
  if (isLfsPointer(bytes)) return t.skip('Ca này chạy với nội dung thật trong workflow assets.');
  const config = JSON.parse(readFileSync(new URL('../assets.config.json', import.meta.url)));
  const kit = config.kits.find(({ file }) => file === 'tower-parts.glb');
  const primitives = towerPrimitives(readGlb(bytes), kit);
  for (const low of [false, true]) {
    const stats = MIDRISE_EXAMPLES.map((recipe) => {
      const plan = towerPlan(recipe).map(([part, position, yaw]) => [
        low ? `${part}_low` : part,
        position,
        yaw,
      ]);
      return towerBatchStats(towerBatches(plan, primitives));
    });
    for (const [index, count] of stats.entries()) {
      assert.ok(
        count.triangles > 0 && count.triangles <= (low ? 5000 : 25000),
        `${index}: ${count.triangles} triangles, low=${low}`,
      );
      assert.ok(count.calls <= 12, `${index}: ${count.calls} calls, low=${low}`);
    }
    assert.ok(stats.reduce((sum, s) => sum + s.triangles, 0) <= (low ? 15000 : 75000));
    assert.ok(stats.reduce((sum, s) => sum + s.calls, 0) <= 36);
  }
});

test('gộp đồ tĩnh theo vật liệu, tầng lặp thành instance, không bỏ vị trí hay tam giác', () => {
  const plan = [
    ['tower_apartment_a', [0, 4, 0], 0],
    ['tower_apartment_a', [0, 8, 0], Math.PI / 2],
    ['tower_shop_a', [0, 0, 0], 0],
    ['tower_terrace_a', [0, 12, 0], 0],
  ];
  const primitives = {
    tower_apartment_a: [{ material: 'surface', triangles: 20 }],
    tower_shop_a: [
      { material: 'surface', triangles: 10 },
      { material: 'glow', triangles: 2 },
    ],
    tower_terrace_a: [{ material: 'surface', triangles: 5 }],
  };
  const batches = towerBatches(plan, primitives);
  assert.deepEqual(towerBatchStats(batches), { triangles: 57, calls: 3 });
  assert.equal(batches.find(({ mode }) => mode === 'instance').items.length, 2);
  assert.throws(() => towerBatches([['missing', [0, 0, 0], 0]], primitives));
});
