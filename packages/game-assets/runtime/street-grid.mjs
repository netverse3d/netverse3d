import { YAW } from './shop-look.mjs';

export const STREET_CELL = 4;
export const STOREY_HEIGHT = 3.8;
export const LOT_CELLS = 2;
export const SIDEWALK_TOP = 0.15;
export const OUTWARD = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] };
export const ALONG = { south: [1, 0], north: [-1, 0], east: [0, -1], west: [0, 1] };

export function cellCentre([x, z], [width, depth]) {
  return [(x - (width - 1) / 2) * STREET_CELL, (z - (depth - 1) / 2) * STREET_CELL];
}

export function lotFrontage(lot, block) {
  const [x, z] = lot.cell;
  const corner = cellCentre([x, z], block.cells);
  const far = cellCentre([x + LOT_CELLS - 1, z + LOT_CELLS - 1], block.cells);
  const centre = [(corner[0] + far[0]) / 2, (corner[1] + far[1]) / 2];
  const [ox, oz] = OUTWARD[lot.facing];
  const half = (LOT_CELLS * STREET_CELL) / 2;
  return {
    centre: [centre[0] + ox * half, centre[1] + oz * half],
    outward: [ox, oz],
    along: ALONG[lot.facing],
    yaw: YAW[lot.facing],
  };
}
