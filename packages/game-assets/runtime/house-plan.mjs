import { snap } from './shop-look.mjs';
import { LOT_CELLS, STREET_CELL, STOREY_HEIGHT, lotFrontage } from './street-grid.mjs';

export const HOUSE_WIDTH = LOT_CELLS * STREET_CELL;
export const HOUSE_DEPTH = HOUSE_WIDTH;
export const HOUSE_WALL_DEPTH = 0.3;
export const HOUSE_EXAMPLE_BLOCK = {
  id: 'house-graybox',
  name: 'Dãy ba nhà 3, 2 và 1 tầng',
  cells: [7, 3],
  roads: [
    ...Array.from({ length: 6 }, (_, index) => ({ cell: [index, 2], kind: 'straight' })),
    { cell: [6, 2], kind: 'corner' },
    { cell: [6, 0], kind: 'straight', facing: 'east' },
    { cell: [6, 1], kind: 'straight', facing: 'east' },
  ],
  sidewalks: [
    ...Array.from({ length: 6 }, (_, index) => ({ cell: [index, 2], side: 'north' })),
    { cell: [6, 0], side: 'west' },
    { cell: [6, 1], side: 'west' },
  ],
  lots: [
    { id: 'end', cell: [0, 0], facing: 'south', storeys: ['a', 'b'], roof: 'a' },
    { id: 'middle', cell: [2, 0], facing: 'south', storeys: ['b'], roof: 'a' },
    { id: 'corner', cell: [4, 0], facing: 'south', storeys: [], roof: 'b' },
  ],
};

export const HOUSE_CORNER_BLOCK = {
  ...HOUSE_EXAMPLE_BLOCK,
  id: 'house-corner-west',
  lots: HOUSE_EXAMPLE_BLOCK.lots.map((lot) =>
    lot.id === 'corner' ? { ...lot, facing: 'west' } : lot,
  ),
};

const storeysOf = (lot, block) => lot.storeys ?? [block.variants?.storey ?? 'a'];
const occupied = (lot) => lot.kind !== 'empty';
const variantFor = (left, right) => (left ? (right ? 'a' : 'c') : right ? 'b' : 'd');

export function housePlan(block) {
  const lots = (block.lots ?? []).filter(occupied);
  const centres = new Map(
    lots.map((lot) => {
      const front = lotFrontage(lot, block);
      return [
        lot.id,
        front.centre.map((value, axis) => value - (front.outward[axis] * HOUSE_DEPTH) / 2),
      ];
    }),
  );
  return lots.flatMap((lot) => {
    const { centre, along, outward, yaw } = lotFrontage(lot, block);
    const storeys = storeysOf(lot, block);
    const roof = lot.roof ?? block.variants?.roof ?? 'a';
    const floors = storeys.length + 1;
    const origin = centre.map((value, axis) => value - (outward[axis] * HOUSE_WALL_DEPTH) / 2);
    const neighbourFloors = (direction) => {
      const own = centres.get(lot.id);
      const neighbour = lots.find(
        (other) =>
          other !== lot &&
          centres
            .get(other.id)
            .every(
              (value, axis) => Math.abs(value - own[axis] - direction[axis] * HOUSE_WIDTH) < 1e-6,
            ),
      );
      return neighbour ? storeysOf(neighbour, block).length + 1 : 0;
    };
    const left = neighbourFloors(along.map((value) => -value)),
      right = neighbourFloors(along),
      joinedFront = neighbourFloors(outward) > 0;
    const place = (kit, slot, variant, height, offset = 0) => ({
      kit,
      slot,
      part: `${slot}_${variant}`,
      position: [
        snap(origin[0] + along[0] * offset),
        snap(height),
        snap(origin[1] + along[1] * offset),
      ],
      yaw,
      lot: lot.id,
    });
    const front = joinedFront
      ? []
      : [-STREET_CELL / 2, STREET_CELL / 2].flatMap((offset) => [
          place('street-parts', 'shopfront', block.variants?.shopfront ?? 'a', 0, offset),
          ...storeys.map((variant, index) =>
            place('street-parts', 'storey', variant, STOREY_HEIGHT * (index + 1), offset),
          ),
          place('street-parts', 'roof', roof, STOREY_HEIGHT * floors, offset),
        ]);
    return [
      ...front,
      ...Array.from({ length: floors }, (_, index) =>
        place(
          'house-shell',
          'house_body',
          String.fromCharCode(
            variantFor(index >= left, index >= right).charCodeAt(0) + (joinedFront ? 4 : 0),
          ),
          STOREY_HEIGHT * index,
        ),
      ),
      place(
        'house-shell',
        'house_roof',
        String.fromCharCode(
          variantFor(floors > left, floors > right).charCodeAt(0) +
            (joinedFront ? 8 : roof === 'b' ? 4 : 0),
        ),
        STOREY_HEIGHT * floors,
      ),
    ];
  });
}
