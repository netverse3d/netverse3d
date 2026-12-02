const GRID = 4;
const FACADES = new Set(['glass', 'louver', 'technical', 'apartment', 'office']);

export const MIDRISE_EXAMPLES = [
  {
    origin: [-24, 0, 0],
    podium: { width: 3, depth: 3, floors: 1, garage: true },
    towers: [{ x: 0, z: 0, width: 3, depth: 3, floors: 5, facade: 'apartment', roof: 'laundry' }],
    litRatio: 0.4,
    palette: 'cam-retro',
  },
  {
    origin: [0, 0, 0],
    podium: { width: 4, depth: 3, floors: 1, garage: true },
    towers: [{ x: 0, z: 0, width: 4, depth: 3, floors: 8, facade: 'office', roof: 'equipment' }],
    litRatio: 0.5,
    palette: 'bien-sau',
  },
  {
    origin: [24, 0, 0],
    podium: { width: 3, depth: 4, floors: 1, garage: true },
    towers: [
      { x: 0, z: 0, width: 3, depth: 4, floors: 11, facade: 'apartment', roof: 'equipment' },
    ],
    litRatio: 0.33,
    palette: 'tim-neon',
  },
];

export const TOWER_EXAMPLES = [
  {
    podium: { width: 6, depth: 5, floors: 3 },
    towers: [{ x: 1, z: 1, width: 4, depth: 3, floors: 20, facade: 'glass' }],
    litRatio: 0.33,
  },
  {
    podium: { width: 8, depth: 5, floors: 2 },
    towers: [
      { x: 0, z: 1, width: 3, depth: 3, floors: 14, facade: 'louver' },
      { x: 5, z: 1, width: 3, depth: 3, floors: 18, facade: 'glass' },
    ],
    litRatio: 0.28,
  },
  {
    podium: { width: 5, depth: 5, floors: 3 },
    towers: [{ x: 1, z: 1, width: 3, depth: 3, floors: 16, facade: 'louver', corner: 'rounded' }],
    litRatio: 0.4,
  },
];

function integer(value, min, max, name) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
}

function validateRecipe({ podium, towers, origin, litRatio }) {
  if (!podium || !Array.isArray(towers) || towers.length < 1 || towers.length > 2) {
    throw new Error('A podium and one or two towers are required');
  }
  integer(podium.width, 3, 12, 'podium.width');
  integer(podium.depth, 3, 12, 'podium.depth');
  integer(podium.floors, 1, 6, 'podium.floors');
  if (podium.garage !== undefined && typeof podium.garage !== 'boolean') {
    throw new Error('podium.garage must be a boolean');
  }
  if (!Array.isArray(origin) || origin.length !== 3 || !origin.every(Number.isFinite)) {
    throw new Error('origin must contain three finite coordinates');
  }
  if (!Number.isFinite(litRatio) || litRatio < 0 || litRatio > 1) {
    throw new Error('litRatio must be between zero and one');
  }
  for (const tower of towers) {
    integer(tower.width, 3, podium.width, 'tower.width');
    integer(tower.depth, 3, podium.depth, 'tower.depth');
    integer(tower.floors, 1, 40, 'tower.floors');
    integer(tower.x, 0, podium.width - tower.width, 'tower.x');
    integer(tower.z, 0, podium.depth - tower.depth, 'tower.z');
    if (!['square', 'rounded'].includes(tower.corner ?? 'square'))
      throw new Error('Unknown tower corner');
    if (!FACADES.has(tower.facade)) throw new Error('Unknown tower facade');
    if (!['frame', 'equipment', 'laundry'].includes(tower.roof ?? 'frame')) {
      throw new Error('Unknown tower roof');
    }
  }
  if (towers.length === 2) {
    const [a, b] = towers;
    if (a.x < b.x + b.width && b.x < a.x + a.width && a.z < b.z + b.depth && b.z < a.z + a.depth) {
      throw new Error('Tower footprints overlap');
    }
  }
}

function perimeter(width, depth, place) {
  for (let x = 0; x < width; x += 1) {
    for (let z = 0; z < depth; z += 1) {
      if (x !== 0 && x !== width - 1 && z !== 0 && z !== depth - 1) continue;
      const corner = (x === 0 || x === width - 1) && (z === 0 || z === depth - 1);
      let quarter = 0;
      if (z === depth - 1) quarter = x === 0 && corner ? 3 : 2;
      else if (x === width - 1) quarter = 1;
      else if (x === 0 && z !== 0) quarter = 3;
      place(x, z, quarter, corner);
    }
  }
}

function terraceAt(x, z, width, depth) {
  const edgeX = x === 0 || x === width - 1;
  const edgeZ = z === 0 || z === depth - 1;
  const variant = edgeX && edgeZ ? 'c' : edgeX || edgeZ ? 'b' : 'a';
  let quarter = 0;
  if (z === depth - 1) quarter = x === 0 && edgeX ? 3 : 2;
  else if (x === width - 1) quarter = 1;
  else if (x === 0 && z !== 0) quarter = 3;
  return [`tower_terrace_${variant}`, quarter];
}

export function towerPlan({ podium, towers, origin = [0, 0, 0], litRatio = 0.33 }) {
  validateRecipe({ podium, towers, origin, litRatio });
  const plan = [];
  const place = (part, x, level, z, quarter = 0) => {
    plan.push([
      part,
      [origin[0] + x * GRID, origin[1] + level * GRID, origin[2] + z * GRID],
      quarter * (-Math.PI / 2) + 0,
    ]);
  };
  const variant = (x, level, z) =>
    ((x * 37 + level * 53 + z * 71) % 101) / 101 < litRatio ? 'b' : 'a';
  for (let level = 0; level < podium.floors; level += 1) {
    perimeter(podium.width, podium.depth, (x, z, quarter, corner) => {
      const slot = corner
        ? 'podium_corner'
        : level === 0 && x === 1 && z === 0
          ? podium.garage
            ? 'garage'
            : 'lobby'
          : level === 0
            ? 'shop'
            : 'glass';
      place(`tower_${slot}_${slot === 'glass' ? variant(x, level, z) : 'a'}`, x, level, z, quarter);
    });
  }
  for (let x = 0; x < podium.width; x += 1) {
    for (let z = 0; z < podium.depth; z += 1) {
      const occupied = towers.some(
        (tower) =>
          x >= tower.x && x < tower.x + tower.width && z >= tower.z && z < tower.z + tower.depth,
      );
      if (!occupied) {
        const [part, quarter] = terraceAt(x, z, podium.width, podium.depth);
        place(part, x, podium.floors, z, quarter);
      }
    }
  }
  for (const tower of towers) {
    for (let level = 0; level < tower.floors; level += 1) {
      perimeter(tower.width, tower.depth, (x, z, quarter, corner) => {
        const slot = corner
          ? 'corner'
          : level % 8 === 7
            ? 'technical'
            : level % 5 === 4 && ['glass', 'louver', 'technical'].includes(tower.facade)
              ? 'louver'
              : tower.facade;
        const suffix = corner
          ? tower.corner === 'rounded'
            ? 'b'
            : 'a'
          : variant(tower.x + x, level, tower.z + z);
        place(`tower_${slot}_${suffix}`, tower.x + x, podium.floors + level, tower.z + z, quarter);
      });
    }
    for (let x = 0; x < tower.width; x += 1) {
      for (let z = 0; z < tower.depth; z += 1) {
        const roof =
          tower.roof === 'laundry'
            ? 'tower_housing_roof_b'
            : tower.roof === 'equipment'
              ? 'tower_housing_roof_a'
              : 'tower_roof_a';
        const [part, quarter] =
          x === 1 && z === 1 ? [roof, 0] : terraceAt(x, z, tower.width, tower.depth);
        place(part, tower.x + x, podium.floors + tower.floors, tower.z + z, quarter);
      }
    }
  }
  return plan;
}
