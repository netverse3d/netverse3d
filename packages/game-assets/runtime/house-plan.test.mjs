import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { HOUSE_EXAMPLE_BLOCK, HOUSE_WIDTH, HOUSE_DEPTH, housePlan } from './house-plan.mjs';
import { facadePlacements } from './street-look.mjs';
import { LOT_CELLS, STREET_CELL, STOREY_HEIGHT, lotFrontage } from './street-grid.mjs';

test('lab và planner dùng cùng công thức; ba nhà 1, 2, 3 tầng đều có thân và mái phủ lô', () => {
  const block = structuredClone(HOUSE_EXAMPLE_BLOCK);
  const plan = housePlan(block);
  assert.deepEqual(facadePlacements(block), plan);
  assert.equal(HOUSE_WIDTH, LOT_CELLS * STREET_CELL);
  assert.equal(HOUSE_DEPTH, 8);
  for (const lot of block.lots) {
    const placements = plan.filter((item) => item.lot === lot.id);
    const floors = lot.storeys.length + 1;
    const bodies = placements.filter((item) => item.slot === 'house_body');
    assert.deepEqual(
      bodies.map((item) => item.position[1]),
      Array.from({ length: floors }, (_, index) => STOREY_HEIGHT * index),
    );
    assert.equal(placements.filter((item) => item.slot === 'house_roof').length, 1);
    assert.ok(
      Math.abs(
        placements.find((item) => item.slot === 'house_roof').position[1] - floors * STOREY_HEIGHT,
      ) < 1e-6,
    );
    assert.equal(placements.filter((item) => item.slot === 'shopfront').length, 2);
    assert.equal(
      placements.filter((item) => item.slot === 'storey').length,
      lot.storeys.length * 2,
    );
  }
});

test('nhà giữa bỏ mặt giáp kín; phần nhô cao hơn nhà bên vẫn có hông', () => {
  const plan = housePlan(HOUSE_EXAMPLE_BLOCK);
  const body = (id) =>
    plan.filter((item) => item.lot === id && item.slot === 'house_body').map((item) => item.part);
  assert.deepEqual(body('end'), ['house_body_c', 'house_body_c', 'house_body_a']);
  assert.deepEqual(body('middle'), ['house_body_d', 'house_body_b']);
  assert.deepEqual(body('corner'), ['house_body_b']);
  const empty = structuredClone(HOUSE_EXAMPLE_BLOCK);
  empty.lots[1].kind = 'empty';
  assert.equal(
    housePlan(empty).some((item) => item.lot === 'middle'),
    false,
  );
  assert.deepEqual(
    housePlan(empty)
      .filter((item) => item.lot === 'end' && item.slot === 'house_body')
      .map((item) => item.part),
    ['house_body_a', 'house_body_a', 'house_body_a'],
  );
});

test('khối cũ không khai trường mới vẫn có nhà hoàn chỉnh và giữ lựa chọn tầng/mái', () => {
  const block = JSON.parse(
    readFileSync(new URL('../blocks/hem-mau.json', import.meta.url), 'utf8'),
  );
  const plan = housePlan(block);
  assert.ok(plan.some((item) => item.kit === 'house-shell'));
  assert.equal(plan.filter((item) => item.slot === 'storey').length, 4);
  assert.equal(
    plan.some((item) => item.lot === 'lo-2'),
    false,
  );
  delete block.lots[0].storeys;
  assert.equal(housePlan(block).filter((item) => item.slot === 'house_body').length, 2);
});

test('bốn hướng đều lùi nửa bề dày tường vào lô, không đổi footprint 8 × 8 m', () => {
  for (const facing of ['north', 'south', 'east', 'west']) {
    const block = { cells: [2, 2], lots: [{ id: 'one', cell: [0, 0], facing, storeys: [] }] };
    const front = lotFrontage(block.lots[0], block);
    const body = housePlan(block).find((item) => item.slot === 'house_body');
    assert.equal(body.yaw, front.yaw);
    for (let axis = 0; axis < 2; axis++)
      assert.ok(
        Math.abs(body.position[axis * 2] - (front.centre[axis] - front.outward[axis] * 0.15)) <
          1e-6,
      );
  }
});

test('mặt giáp nhà dùng tường chung tới mái, kể cả khi cao hơn nhà bên', () => {
  const block = structuredClone(HOUSE_EXAMPLE_BLOCK);
  const corner = block.lots.at(-1);
  corner.facing = 'west';
  const covered = housePlan(block).filter((item) => item.lot === corner.id);
  assert.equal(
    covered.some((item) => item.kit === 'street-parts'),
    false,
  );
  assert.equal(covered.find((item) => item.slot === 'house_body').part, 'house_body_e');
  assert.equal(covered.find((item) => item.slot === 'house_roof').part, 'house_roof_i');
  corner.storeys = ['a', 'b'];
  const taller = housePlan(block).filter((item) => item.lot === corner.id);
  assert.deepEqual(
    taller.filter((item) => item.slot === 'house_body').map((item) => item.part),
    ['house_body_e', 'house_body_e', 'house_body_e'],
  );
  assert.deepEqual(
    taller.filter((item) => item.slot === 'storey').map((item) => item.position[1]),
    [],
  );
  assert.equal(taller.filter((item) => item.slot === 'roof').length, 0);
  block.lots[1].kind = 'empty';
  assert.equal(
    housePlan(block).filter((item) => item.lot === corner.id && item.slot === 'shopfront').length,
    2,
  );
});
