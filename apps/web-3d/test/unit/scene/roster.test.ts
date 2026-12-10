import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRoster } from '../../../src/scene/roster.ts';

interface Actor {
  id: string;
  at: [number, number, number];
  removed: boolean;
}

function track() {
  const made: Actor[] = [];
  const roster = createRoster<Actor>({
    create: (person) => {
      const actor = {
        id: person.playerId,
        at: [person.x, person.z, person.yaw] as Actor['at'],
        removed: false,
      };
      made.push(actor);
      return actor;
    },
    place: (actor, person) => {
      actor.at = [person.x, person.z, person.yaw];
    },
    remove: (actor) => {
      actor.removed = true;
    },
  });
  return { roster, made };
}

const at = (playerId: string, x: number, z = 0, yaw = 0) => ({ playerId, x, z, yaw });

test('người mới vào thì tạo nhân vật đúng vị trí và hướng', () => {
  const { roster, made } = track();
  roster.sync([at('a', 1, 2, 0.5), at('b', 3)]);
  assert.deepEqual(
    made.map(({ id, at }) => [id, at]),
    [
      ['a', [1, 2, 0.5]],
      ['b', [3, 0, 0]],
    ],
  );
});

test('người đã có thì chỉ dời chỗ, không tạo nhân vật mới', () => {
  const { roster, made } = track();
  roster.sync([at('a', 1)]);
  roster.sync([at('a', 4, 5, 1)]);
  assert.equal(made.length, 1);
  assert.deepEqual(made[0]?.at, [4, 5, 1]);
});

test('người rời phòng thì gỡ nhân vật; xoá hết thì gỡ mọi nhân vật và nhớ danh sách để dựng lại', () => {
  const { roster, made } = track();
  roster.sync([at('a', 1), at('b', 2)]);
  roster.sync([at('b', 2)]);
  assert.deepEqual(
    made.map(({ id, removed }) => [id, removed]),
    [
      ['a', true],
      ['b', false],
    ],
  );
  roster.clear();
  assert.equal(made[1]?.removed, true);
  roster.rebuild();
  assert.deepEqual(
    made.slice(2).map(({ id }) => id),
    ['b'],
  );
  assert.deepEqual(
    [...roster.actors()].map(({ id }) => id),
    ['b'],
  );
});
