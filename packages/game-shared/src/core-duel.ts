export type Side = 'A' | 'B';
export type PieceKind = 'melee' | 'mobile' | 'ranged';
export type Cell = Readonly<{ x: number; y: number }>;
export type Piece = Readonly<{
  id: string;
  side: Side;
  kind: PieceKind;
  order: number;
  position: Cell;
  health: number;
}>;
export type Core = Readonly<{ position: Cell; health: number }>;
export type DuelState = Readonly<{
  seed: number;
  turn: Side;
  turns: Readonly<Record<Side, number>>;
  cores: Readonly<Record<Side, Core>>;
  pieces: readonly Piece[];
}>;
export type DuelMove =
  Readonly<{ type: 'pass' }> | Readonly<{ type: 'unit'; pieceId: string; to: Cell; attack?: Cell }>;
export type DuelResult = Readonly<{
  winner: Side | null;
  reason: 'core-destroyed' | 'army-defeated' | 'turn-limit';
}>;

export const CORE_DUEL_RULES = Object.freeze({
  size: 7,
  coreHealth: 8,
  turnsPerSide: 40,
  pieces: Object.freeze({
    melee: Object.freeze({ health: 4, movement: 1, range: 1, damage: 2 }),
    mobile: Object.freeze({ health: 3, movement: 3, range: 1, damage: 1 }),
    ranged: Object.freeze({ health: 2, movement: 1, range: 2, damage: 2 }),
  }),
});

const SIDES: readonly Side[] = ['A', 'B'];
const INITIAL: readonly Readonly<{ kind: PieceKind; x: number; y: number }>[] = [
  { kind: 'melee', x: 2, y: 1 },
  { kind: 'melee', x: 4, y: 1 },
  { kind: 'mobile', x: 3, y: 1 },
  { kind: 'ranged', x: 1, y: 0 },
  { kind: 'ranged', x: 5, y: 0 },
];

function other(side: Side): Side {
  return side === 'A' ? 'B' : 'A';
}

function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

function cellOrder(a: Cell, b: Cell): number {
  return a.x - b.x || a.y - b.y;
}

function distance(a: Cell, b: Cell): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function createDuel(seed: number): DuelState {
  if (!Number.isSafeInteger(seed)) throw new TypeError('Seed must be a safe integer');
  return {
    seed: seed === 0 ? 0 : seed,
    turn: Math.abs(seed % 2) === 0 ? 'A' : 'B',
    turns: { A: 0, B: 0 },
    cores: {
      A: { position: { x: 3, y: 0 }, health: CORE_DUEL_RULES.coreHealth },
      B: { position: { x: 3, y: 6 }, health: CORE_DUEL_RULES.coreHealth },
    },
    pieces: SIDES.flatMap((side) =>
      INITIAL.map(({ kind, x, y }, order) => ({
        id: `${side}-${order}`,
        side,
        kind,
        order,
        position: { x, y: side === 'A' ? y : CORE_DUEL_RULES.size - 1 - y },
        health: CORE_DUEL_RULES.pieces[kind].health,
      })),
    ),
  };
}

export function getResult(state: DuelState): DuelResult | null {
  for (const side of SIDES) {
    if (state.cores[side].health <= 0) return { winner: other(side), reason: 'core-destroyed' };
  }
  const health = (side: Side) =>
    state.pieces
      .filter((piece) => piece.side === side)
      .reduce((sum, piece) => sum + piece.health, 0);
  for (const side of SIDES) {
    if (!state.pieces.some((piece) => piece.side === side && piece.health > 0))
      return { winner: other(side), reason: 'army-defeated' };
  }
  if (SIDES.every((side) => state.turns[side] >= CORE_DUEL_RULES.turnsPerSide)) {
    const score = state.cores.A.health - state.cores.B.health || health('A') - health('B');
    return { winner: score === 0 ? null : score > 0 ? 'A' : 'B', reason: 'turn-limit' };
  }
  return null;
}

function occupied(state: DuelState, cell: Cell, movingId: string): boolean {
  return (
    SIDES.some((side) => sameCell(state.cores[side].position, cell)) ||
    state.pieces.some((piece) => piece.id !== movingId && sameCell(piece.position, cell))
  );
}

function destinations(state: DuelState, piece: Piece): Cell[] {
  const queue = [{ cell: piece.position, steps: 0 }];
  const visited = new Set([`${piece.position.x},${piece.position.y}`]);
  const cells: Cell[] = [];
  for (let index = 0; index < queue.length; index++) {
    const { cell, steps } = queue[index]!;
    cells.push({ ...cell });
    if (steps === CORE_DUEL_RULES.pieces[piece.kind].movement) continue;
    for (const next of [
      { x: cell.x - 1, y: cell.y },
      { x: cell.x + 1, y: cell.y },
      { x: cell.x, y: cell.y - 1 },
      { x: cell.x, y: cell.y + 1 },
    ]) {
      if (
        next.x < 0 ||
        next.y < 0 ||
        next.x >= CORE_DUEL_RULES.size ||
        next.y >= CORE_DUEL_RULES.size
      )
        continue;
      const key = `${next.x},${next.y}`;
      if (visited.has(key) || occupied(state, next, piece.id)) continue;
      visited.add(key);
      queue.push({ cell: next, steps: steps + 1 });
    }
  }
  return cells.sort(cellOrder);
}

function canAttack(state: DuelState, piece: Piece, from: Cell, target: Cell): boolean {
  const aligned = from.x === target.x || from.y === target.y;
  const range = CORE_DUEL_RULES.pieces[piece.kind].range;
  if (!aligned || distance(from, target) !== range) return false;
  return (
    range === 1 ||
    !occupied(state, { x: (from.x + target.x) / 2, y: (from.y + target.y) / 2 }, piece.id)
  );
}

export function legalMoves(state: DuelState): DuelMove[] {
  if (getResult(state)) return [];
  const enemy = other(state.turn);
  const targets = [
    state.cores[enemy].position,
    ...state.pieces.filter((piece) => piece.side === enemy).map((piece) => piece.position),
  ].sort(cellOrder);
  const moves: DuelMove[] = [];
  for (const piece of state.pieces
    .filter((piece) => piece.side === state.turn)
    .sort((a, b) => a.order - b.order)) {
    for (const to of destinations(state, piece)) {
      moves.push({ type: 'unit', pieceId: piece.id, to });
      for (const target of targets) {
        if (canAttack(state, piece, to, target))
          moves.push({ type: 'unit', pieceId: piece.id, to: { ...to }, attack: { ...target } });
      }
    }
  }
  moves.push({ type: 'pass' });
  return moves;
}

function sameMove(a: DuelMove, b: DuelMove): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'pass' || b.type === 'pass') return true;
  return (
    a.pieceId === b.pieceId &&
    sameCell(a.to, b.to) &&
    (a.attack ? Boolean(b.attack && sameCell(a.attack, b.attack)) : b.attack === undefined)
  );
}

export function applyMove(state: DuelState, move: DuelMove): DuelState {
  const selected = legalMoves(state).find((candidate) => sameMove(candidate, move));
  if (!selected) throw new RangeError('Illegal core duel move');
  const acting =
    selected.type === 'unit' ? state.pieces.find((piece) => piece.id === selected.pieceId)! : null;
  const attack = selected.type === 'unit' ? selected.attack : undefined;
  const damage = acting ? CORE_DUEL_RULES.pieces[acting.kind].damage : 0;
  const cores = Object.fromEntries(
    SIDES.map((side) => [
      side,
      {
        position: { ...state.cores[side].position },
        health: Math.max(
          0,
          state.cores[side].health -
            (attack && sameCell(attack, state.cores[side].position) ? damage : 0),
        ),
      },
    ]),
  ) as Record<Side, Core>;
  return {
    seed: state.seed,
    turn: other(state.turn),
    turns: { ...state.turns, [state.turn]: state.turns[state.turn] + 1 },
    cores,
    pieces: state.pieces.flatMap((piece) => {
      const health = piece.health - (attack && sameCell(attack, piece.position) ? damage : 0);
      if (health <= 0) return [];
      return [
        {
          ...piece,
          health,
          position:
            selected.type === 'unit' && selected.pieceId === piece.id
              ? { ...selected.to }
              : { ...piece.position },
        },
      ];
    }),
  };
}

function botRank(state: DuelState, move: DuelMove): number[] {
  if (move.type === 'pass') return [4, 0, 0, 0, 0, 0, 0];
  const piece = state.pieces.find((piece) => piece.id === move.pieceId)!;
  const core = state.cores[other(state.turn)];
  let priority = 3;
  let score = distance(move.to, core.position);
  if (move.attack) {
    score = 0;
    if (sameCell(move.attack, core.position)) priority = 0;
    else {
      const victim = state.pieces.find((candidate) => sameCell(candidate.position, move.attack!))!;
      priority = victim.health <= CORE_DUEL_RULES.pieces[piece.kind].damage ? 1 : 2;
      if (priority === 2) score = victim.health;
    }
  }
  return [
    priority,
    score,
    piece.order,
    move.to.x,
    move.to.y,
    move.attack?.x ?? -1,
    move.attack?.y ?? -1,
  ];
}

function compareRank(a: readonly number[], b: readonly number[]): number {
  for (let index = 0; index < a.length; index++) {
    const difference = a[index]! - b[index]!;
    if (difference) return difference;
  }
  return 0;
}

export function chooseBotMove(state: DuelState): DuelMove | null {
  let best: DuelMove | null = null;
  let rank: number[] | null = null;
  for (const move of legalMoves(state)) {
    const candidate = botRank(state, move);
    if (!rank || compareRank(candidate, rank) < 0) {
      best = move;
      rank = candidate;
    }
  }
  return best;
}
