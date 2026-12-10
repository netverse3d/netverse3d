import type { FloorPoint } from '@netverse/game-shared/movement';
import type { NearbyAction } from '../state/shop-slice.ts';

export interface ActionPoint extends NearbyAction {
  readonly enabled: boolean;
  readonly anchor: FloorPoint;
  readonly reaches: (player: FloorPoint) => boolean;
}

export function floorDistance(from: FloorPoint, to: FloorPoint): number {
  return Math.hypot(from.x - to.x, from.z - to.z);
}

function before(candidate: ActionPoint, best: ActionPoint, player: FloorPoint): boolean {
  const lead = floorDistance(candidate.anchor, player) - floorDistance(best.anchor, player);
  if (lead !== 0) return lead < 0;
  return candidate.target.localeCompare(best.target, 'en', { numeric: true }) < 0;
}

export function nearestAction(
  player: FloorPoint,
  points: readonly ActionPoint[],
): ActionPoint | null {
  let best: ActionPoint | null = null;
  for (const point of points) {
    if (!point.enabled || !point.reaches(player)) continue;
    if (best === null || before(point, best, player)) best = point;
  }
  return best;
}

export function nearbyActionOf(point: ActionPoint | null): NearbyAction | null {
  if (!point) return null;
  const { id, target, label, key } = point;
  return { id, target, label, key };
}
