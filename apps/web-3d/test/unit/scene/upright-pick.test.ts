import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickUpright } from '../../../src/scene/upright-pick.ts';

const BODY = { radius: 0.4, height: 1.8 };
const people = [
  { playerId: 'gan', x: 0, z: -3 },
  { playerId: 'xa', x: 0, z: -6 },
  { playerId: 'ben', x: 2, z: -3 },
];

test('tia nhìn ngang trúng người gần nhất trên đường nhìn', () => {
  const ray = { origin: { x: 0, y: 1, z: 0 }, direction: { x: 0, y: 0, z: -1 } };
  assert.equal(pickUpright(ray, people, BODY), 'gan');
});

test('tia lệch khỏi mọi thân người thì không trúng ai', () => {
  const ray = { origin: { x: 1, y: 1, z: 0 }, direction: { x: 0, y: 0, z: -1 } };
  assert.equal(pickUpright(ray, people, BODY), null);
});

test('tia đi trên đầu hoặc dưới chân thì không trúng', () => {
  const high = { origin: { x: 0, y: 2.5, z: 0 }, direction: { x: 0, y: 0, z: -1 } };
  const low = { origin: { x: 0, y: -0.5, z: 0 }, direction: { x: 0, y: 0, z: -1 } };
  assert.equal(pickUpright(high, people, BODY), null);
  assert.equal(pickUpright(low, people, BODY), null);
});

test('camera nhìn chéo từ trên cao xuống trúng qua đỉnh đầu', () => {
  const ray = { origin: { x: 2, y: 10, z: -3 }, direction: { x: 0, y: -1, z: 0 } };
  assert.equal(pickUpright(ray, people, BODY), 'ben');
  const slanted = { origin: { x: 2, y: 6, z: 3 }, direction: { x: 0, y: -0.8, z: -1 } };
  assert.equal(pickUpright(slanted, people, BODY), 'ben');
});

test('người sau lưng camera không bị chọn', () => {
  const ray = { origin: { x: 0, y: 1, z: -4 }, direction: { x: 0, y: 0, z: 1 } };
  assert.equal(pickUpright(ray, people, BODY), 'gan');
  const away = { origin: { x: 0, y: 1, z: -7 }, direction: { x: 0, y: 0, z: -1 } };
  assert.equal(pickUpright(away, people, BODY), null);
});
