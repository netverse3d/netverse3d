import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nearestAction } from '../../../src/game/interactions.ts';
import {
  PERSON_REACH,
  distancesFrom,
  personActions,
  type NearbyPerson,
} from '../../../src/game/people.ts';

const ME = { x: 0, z: 0 };

function person(playerId: string, x: number, z: number, account = true): NearbyPerson {
  return { playerId, x, z, account };
}

test('người có tài khoản cách 1,4 m là mục tiêu tương tác, cách 1,6 m thì không', () => {
  assert.equal(PERSON_REACH, 1.5);
  const near = nearestAction(ME, personActions([person('lan', 1.4, 0)]));
  assert.equal(near?.target, 'lan');
  assert.equal(near?.label, 'interact');
  assert.equal(nearestAction(ME, personActions([person('lan', 1.6, 0)])), null);
});

test('khách đứng sát cũng không thành mục tiêu tương tác', () => {
  assert.equal(nearestAction(ME, personActions([person('guest', 0.5, 0, false)])), null);
});

test('hai người trong tầm thì chọn người gần hơn', () => {
  const actions = personActions([person('far', 1.2, 0), person('near', 0, 0.8)]);
  assert.equal(nearestAction(ME, actions)?.target, 'near');
});

test('khoảng cách làm tròn tới mét, dưới 1 m ghi 0 để hiện là ngay cạnh', () => {
  assert.deepEqual(
    distancesFrom(ME, [person('a', 0.9, 0), person('b', 1.4, 0), person('c', 3, 4)]),
    { a: 0, b: 1, c: 5 },
  );
});
