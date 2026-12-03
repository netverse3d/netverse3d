import { junctionPlanFor } from './city-map.mjs';
import { createJunctionPlan } from './signal-phases.mjs';
import { SIDEWALK_TOP, STREET_CELL } from './street-look.mjs';

const DIRECTIONS = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };

export function sidewalkCrossings(junction, { position, grid = STREET_CELL }) {
  const plan = createJunctionPlan(junctionPlanFor(junction));
  const crossings = plan.crossings.map(({ id }) => {
    const arm = junction.arms.find((item) => item.id === id);
    const direction = DIRECTIONS[id];
    const across = [-direction[1], direction[0]];
    const centre = position.map(
      (value, axis) => value + direction[axis] * (arm.stopLine - grid / 2),
    );
    const curbs = [-1, 1].map((side) =>
      centre.map((value, axis) => value + across[axis] * side * (STREET_CELL / 2 - 0.5)),
    );
    return { id, centre, curbs, yaw: Math.atan2(across[0], across[1]) };
  });
  return { plan, crossings };
}

export function sidewalkHeight(x, z, crossings) {
  for (const crossing of crossings) {
    const [a, b] = crossing.curbs;
    const axis = a[0] === b[0] ? 1 : 0;
    const point = [x, z];
    if (Math.abs(point[1 - axis] - crossing.centre[1 - axis]) > 1) continue;
    const distance = Math.abs(point[axis] - crossing.centre[axis]);
    if (distance > STREET_CELL / 2) continue;
    return 0.02 + (SIDEWALK_TOP - 0.02) * Math.max(0, distance - (STREET_CELL / 2 - 1));
  }
  return SIDEWALK_TOP;
}
