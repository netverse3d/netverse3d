import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyMove,
  chooseBotMove,
  CORE_DUEL_RULES,
  createDuel,
  getResult,
  legalMoves,
  type Cell,
  type DuelMove,
  type DuelState,
} from '../../src/core-duel.ts';

const cell = (x: number, y: number): Cell => ({ x, y });
const move = (pieceId: string, x: number, y: number, attack?: Cell): DuelMove => ({
  type: 'unit',
  pieceId,
  to: cell(x, y),
  ...(attack ? { attack } : {}),
});

function board(positions: Record<string, [number, number, number?]>): DuelState {
  const state = createDuel(0);
  return {
    ...state,
    pieces: Object.entries(positions).map(([id, [x, y, health]]) => {
      const piece = state.pieces.find((piece) => piece.id === id);
      assert.ok(piece, id);
      return { ...piece, position: cell(x, y), health: health ?? piece.health };
    }),
  };
}

function has(state: DuelState, action: DuelMove): boolean {
  return legalMoves(state).some(
    (candidate) => JSON.stringify(candidate) === JSON.stringify(action),
  );
}

function deepFreeze(value: unknown): void {
  if (!value || typeof value !== 'object') return;
  for (const child of Object.values(value)) deepFreeze(child);
  Object.freeze(value);
}

test('AC-1 bàn 7 × 7, lõi và mười quân đúng ô, máu, thứ tự của luật v0', () => {
  assert.equal(CORE_DUEL_RULES.size, 7);
  const state = createDuel(0);
  assert.deepEqual(state.turns, { A: 0, B: 0 });
  assert.deepEqual(state.cores, {
    A: { position: cell(3, 0), health: 8 },
    B: { position: cell(3, 6), health: 8 },
  });
  assert.deepEqual(
    state.pieces.map(({ id, kind, position, health, order }) => [
      id,
      kind,
      position.x,
      position.y,
      health,
      order,
    ]),
    [
      ['A-0', 'melee', 2, 1, 4, 0],
      ['A-1', 'melee', 4, 1, 4, 1],
      ['A-2', 'mobile', 3, 1, 3, 2],
      ['A-3', 'ranged', 1, 0, 2, 3],
      ['A-4', 'ranged', 5, 0, 2, 4],
      ['B-0', 'melee', 2, 5, 4, 0],
      ['B-1', 'melee', 4, 5, 4, 1],
      ['B-2', 'mobile', 3, 5, 3, 2],
      ['B-3', 'ranged', 1, 6, 2, 3],
      ['B-4', 'ranged', 5, 6, 2, 4],
    ],
  );
});

test('AC-1 seed tất định và có bên A, B đi trước; từ chối seed không nguyên hữu hạn', () => {
  assert.equal(createDuel(0).turn, 'A');
  assert.equal(createDuel(1).turn, 'B');
  assert.deepEqual(createDuel(-0), createDuel(0));
  assert.deepEqual(createDuel(-17), createDuel(-17));
  for (const seed of [NaN, Infinity, 0.5, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => createDuel(seed), TypeError);
});

test('AC-2 cận chiến và tầm xa đi một ô, cơ động đi ba ô qua các bước vuông góc', () => {
  for (const id of ['A-0', 'A-3']) {
    const state = board({ [id]: [2, 2], 'B-0': [6, 6] });
    assert.ok(has(state, move(id, 2, 2)));
    for (const [x, y] of [
      [1, 2],
      [3, 2],
      [2, 1],
      [2, 3],
    ])
      assert.ok(has(state, move(id, x!, y!)));
    assert.equal(has(state, move(id, 4, 2)), false);
    assert.equal(has(state, move(id, 3, 3)), false);
  }
  const mobile = board({ 'A-2': [2, 2], 'B-0': [6, 6] });
  assert.ok(has(mobile, move('A-2', 5, 2)));
  assert.ok(has(mobile, move('A-2', 2, 5)));
  assert.ok(has(mobile, move('A-2', 4, 3)));
  assert.equal(has(mobile, move('A-2', 4, 4)), false);
});

test('AC-2 đi vòng vật cản được nếu tổng đường không vượt tầm, không xuyên quân hoặc lõi', () => {
  for (const blocker of ['A-0', 'B-0']) {
    const positions: Record<string, [number, number, number?]> = {
      'A-2': [0, 3],
      'B-1': [6, 6],
      [blocker]: [1, 3],
    };
    const state = board(positions);
    assert.ok(has(state, move('A-2', 1, 4)));
    assert.equal(has(state, move('A-2', 1, 3)), false);
    assert.equal(has(state, move('A-2', 3, 3)), false);
  }
  const core = board({ 'A-2': [2, 0], 'B-0': [6, 6] });
  assert.equal(has(core, move('A-2', 4, 0)), false);
  assert.equal(has(core, move('A-2', 3, 0)), false);
});

test('AC-2 đứng đánh, đi rồi đánh, đi không đánh và nghỉ đều tiêu thụ đúng một lượt', () => {
  const state = board({ 'A-0': [2, 2], 'B-0': [2, 3] });
  const hit = applyMove(state, move('A-0', 2, 2, cell(2, 3)));
  assert.equal(hit.pieces.find((piece) => piece.id === 'B-0')!.health, 2);
  assert.equal(hit.turn, 'B');
  assert.deepEqual(hit.turns, { A: 1, B: 0 });
  const moved = applyMove(state, move('A-0', 1, 2));
  assert.deepEqual(moved.pieces.find((piece) => piece.id === 'A-0')!.position, cell(1, 2));
  assert.equal(moved.pieces.find((piece) => piece.id === 'B-0')!.health, 4);
  const afterPass = applyMove(state, { type: 'pass' });
  assert.deepEqual(afterPass.pieces, state.pieces);
  assert.deepEqual(afterPass.turns, { A: 1, B: 0 });
  const walking = board({ 'A-0': [2, 2], 'B-0': [2, 4] });
  assert.ok(has(walking, move('A-0', 2, 3, cell(2, 4))));
  const mobile = board({ 'A-2': [0, 2], 'B-0': [4, 2] });
  assert.equal(
    applyMove(mobile, move('A-2', 3, 2, cell(4, 2))).pieces.find((p) => p.id === 'B-0')!.health,
    3,
  );
});

test('AC-2 tầm xa chỉ đánh đúng hai ô thẳng hàng, không đánh kề hay chéo', () => {
  const state = board({
    'A-3': [2, 2],
    'B-0': [2, 4],
    'B-1': [3, 3],
    'B-2': [3, 2],
    'B-4': [5, 2],
  });
  assert.ok(has(state, move('A-3', 2, 2, cell(2, 4))));
  for (const target of [cell(3, 3), cell(3, 2), cell(5, 2)])
    assert.equal(has(state, move('A-3', 2, 2, target)), false);
});

test('AC-2 ô xuất phát của quân tầm xa được giải phóng trước lúc kiểm đường bắn', () => {
  const state = board({ 'A-3': [2, 2], 'B-0': [2, 1] });
  assert.ok(has(state, move('A-3', 2, 3, cell(2, 1))));
  const after = applyMove(state, move('A-3', 2, 3, cell(2, 1)));
  assert.equal(after.pieces.find((p) => p.id === 'B-0')!.health, 2);
});

test('AC-3 đường bắn bị chặn bởi quân mình, quân địch hoặc lõi', () => {
  for (const id of ['A-0', 'B-1']) {
    const state = board({ 'A-3': [2, 2], 'B-0': [2, 4], [id]: [2, 3] });
    assert.equal(has(state, move('A-3', 2, 2, cell(2, 4))), false);
    assert.throws(() => applyMove(state, move('A-3', 2, 2, cell(2, 4))), RangeError);
  }
  const state = board({ 'A-3': [2, 0], 'B-0': [4, 0] });
  assert.throws(() => applyMove(state, move('A-3', 2, 0, cell(4, 0))), RangeError);
});

test('AC-3 từ chối nước sai mà không thay đổi trạng thái đóng băng', () => {
  const state = board({ 'A-0': [2, 2], 'A-1': [1, 2], 'B-0': [2, 3] });
  const original = JSON.stringify(state);
  deepFreeze(state);
  for (const action of [
    move('A-0', -1, 2),
    move('A-0', 1, 2),
    move('A-0', 2, 3),
    move('A-0', 4, 2),
    move('B-0', 3, 3),
    move('missing', 2, 2),
    move('A-0', 2, 2, cell(1, 2)),
    move('A-0', 2, 2, cell(5, 5)),
  ]) {
    assert.throws(() => applyMove(state, action), RangeError);
    assert.equal(JSON.stringify(state), original);
  }
});

test('AC-4 phá lõi thắng ngay, máu lõi dừng ở không, không nhận thêm nước đi', () => {
  const base = board({ 'A-0': [3, 5], 'B-0': [6, 6] });
  const state = { ...base, cores: { ...base.cores, B: { ...base.cores.B, health: 1 } } };
  const after = applyMove(state, move('A-0', 3, 5, cell(3, 6)));
  assert.equal(after.cores.B.health, 0);
  assert.deepEqual(getResult(after), { winner: 'A', reason: 'core-destroyed' });
  assert.deepEqual(legalMoves(after), []);
  assert.equal(chooseBotMove(after), null);
  assert.throws(() => applyMove(after, { type: 'pass' }), RangeError);
});

test('AC-4 quân hết máu bị gỡ; hết quân thua ngay dù lõi vẫn còn nguyên', () => {
  const state = board({ 'A-0': [2, 2], 'B-0': [2, 3, 1] });
  const after = applyMove(state, move('A-0', 2, 2, cell(2, 3)));
  assert.equal(
    after.pieces.some((p) => p.id === 'B-0'),
    false,
  );
  assert.equal(after.cores.B.health, 8);
  assert.deepEqual(getResult(after), { winner: 'A', reason: 'army-defeated' });
});

test('AC-4 đủ 40 lượt mỗi bên mới phân thắng theo lõi, rồi máu quân, rồi hoà', () => {
  const base = board({ 'A-0': [2, 2, 3], 'B-0': [5, 5, 1] });
  const before = { ...base, turns: { A: 39, B: 39 } };
  const halfway = applyMove(before, { type: 'pass' });
  assert.equal(getResult(halfway), null);
  assert.deepEqual(getResult(applyMove(halfway, { type: 'pass' })), {
    winner: 'A',
    reason: 'turn-limit',
  });
  const limit = { ...base, turns: { A: 40, B: 40 } };
  assert.deepEqual(
    getResult({ ...limit, cores: { ...limit.cores, A: { ...limit.cores.A, health: 7 } } }),
    { winner: 'B', reason: 'turn-limit' },
  );
  const tied = { ...limit, pieces: limit.pieces.map((piece) => ({ ...piece, health: 3 })) };
  assert.deepEqual(getResult(tied), { winner: null, reason: 'turn-limit' });
  assert.deepEqual(
    getResult({ ...limit, cores: { ...limit.cores, B: { ...limit.cores.B, health: 7 } } }),
    { winner: 'A', reason: 'turn-limit' },
  );
});

test('AC-5 phát lại cùng seed và nước đi, qua JSON giữa chừng vẫn trùng trạng thái', () => {
  const initial = createDuel(7);
  const original = JSON.stringify(initial);
  deepFreeze(initial);
  let state = initial;
  const actions: DuelMove[] = [];
  for (let index = 0; index < 12 && !getResult(state); index++) {
    const action = chooseBotMove(state)!;
    actions.push(action);
    state = applyMove(state, action);
  }
  let replay = createDuel(7);
  for (const action of actions)
    replay = applyMove(
      JSON.parse(JSON.stringify(replay)) as DuelState,
      JSON.parse(JSON.stringify(action)) as DuelMove,
    );
  assert.deepEqual(replay, state);
  assert.deepEqual(getResult(replay), getResult(state));
  assert.equal(JSON.stringify(initial), original);
});

test('AC-6 bot đánh lõi trước cả nước hạ quân', () => {
  const state = board({ 'A-0': [2, 2], 'A-3': [3, 4], 'B-0': [2, 3, 1] });
  assert.deepEqual(chooseBotMove(state), move('A-3', 3, 4, cell(3, 6)));
});

test('AC-6 bot hạ quân trước nước chỉ gây thương tích', () => {
  const state = board({ 'A-0': [2, 2], 'A-1': [5, 2], 'B-0': [2, 3, 3], 'B-1': [5, 3, 2] });
  assert.deepEqual(chooseBotMove(state), move('A-1', 5, 2, cell(5, 3)));
});

test('AC-6 khi không hạ được quân, bot đánh mục tiêu ít máu nhất', () => {
  const state = board({ 'A-2': [3, 1], 'B-0': [2, 1, 3], 'B-1': [4, 1, 2] });
  assert.deepEqual(chooseBotMove(state), move('A-2', 3, 1, cell(4, 1)));
});

test('AC-6 khi chưa đánh được, bot chọn ô gần lõi nhất theo Manhattan', () => {
  const state = board({ 'A-0': [0, 1], 'A-2': [6, 1], 'B-0': [0, 6] });
  assert.deepEqual(chooseBotMove(state), move('A-2', 3, 1));
});

test('AC-6 phá thế ngang theo thứ tự quân, rồi cột và hàng ô đích, rồi mục tiêu', () => {
  const walking = board({ 'A-0': [1, 2], 'A-1': [5, 2], 'B-0': [3, 4] });
  assert.deepEqual(chooseBotMove(walking), move('A-0', 1, 3));
  const columns = board({ 'A-0': [3, 3], 'B-0': [2, 3], 'B-1': [4, 3] });
  assert.deepEqual(chooseBotMove(columns), move('A-0', 3, 3, cell(2, 3)));
  const rows = board({ 'A-0': [3, 3], 'B-0': [3, 2], 'B-1': [3, 4] });
  assert.deepEqual(chooseBotMove(rows), move('A-0', 3, 3, cell(3, 2)));
});

test('AC-6 hai bot đấu từ 100 seed, mọi nước hợp lệ, kết thúc không quá 80 lượt', () => {
  for (let seed = 0; seed < 100; seed++) {
    let state = createDuel(seed);
    let turns = 0;
    while (!getResult(state)) {
      const original = JSON.stringify(state);
      const action = chooseBotMove(state);
      assert.ok(action);
      assert.ok(has(state, action));
      assert.equal(JSON.stringify(state), original);
      state = applyMove(state, action);
      assert.ok(++turns <= 80);
    }
    assert.ok(state.turns.A <= 40 && state.turns.B <= 40);
  }
});
