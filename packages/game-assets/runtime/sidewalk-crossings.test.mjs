import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sidewalkCrossings, sidewalkHeight } from './sidewalk-crossings.mjs';

for (const [id, centre, curbs] of [
  [
    'west',
    [6, 4],
    [
      [6, 5.5],
      [6, 2.5],
    ],
  ],
  [
    'east',
    [14, 4],
    [
      [14, 2.5],
      [14, 5.5],
    ],
  ],
  [
    'north',
    [10, 0],
    [
      [8.5, 0],
      [11.5, 0],
    ],
  ],
  [
    'south',
    [10, 8],
    [
      [11.5, 8],
      [8.5, 8],
    ],
  ],
]) {
  test(`Vạch ${id} dùng đúng mã đăng ký, nằm sau vạch dừng và có hai lề đối diện`, () => {
    const junction = {
      arms: [{ id, crossing: true, stopLine: 6 }],
      signal: { green: 8, yellow: 2, allRed: 3 },
    };
    const {
      plan,
      crossings: [crossing],
    } = sidewalkCrossings(junction, { position: [10, 4] });
    assert.equal(crossing.id, plan.crossings[0].id);
    assert.deepEqual(crossing.centre, centre);
    assert.deepEqual(crossing.curbs, curbs);
    assert.equal(sidewalkHeight(...centre, [crossing]), 0.02);
    for (const curb of curbs)
      assert.ok(Math.abs(sidewalkHeight(...curb, [crossing]) - 0.085) < 1e-9);
    assert.equal(sidewalkHeight(100, 100, [crossing]), 0.15);
  });
}

test('Không sinh vạch cho nhánh bản đồ chưa đánh dấu crossing', () => {
  assert.deepEqual(
    sidewalkCrossings(
      { arms: [{ id: 'west', crossing: false }], signal: { green: 8, yellow: 2, allRed: 3 } },
      { position: [0, 0] },
    ).crossings,
    [],
  );
});
