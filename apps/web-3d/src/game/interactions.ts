import type { FloorPoint } from '@netverse/game-shared/movement';
import type { NearbyAction } from '../state/shop-slice.ts';

export interface ActionPoint extends NearbyAction {
  readonly enabled: boolean;
  readonly anchor: FloorPoint;
  readonly reaches: (player: FloorPoint) => boolean;
}

function distance(from: FloorPoint, to: FloorPoint): number {
  return Math.sqrt((from.x - to.x) ** 2 + (from.z - to.z) ** 2);
}

function before(candidate: ActionPoint, best: ActionPoint, player: FloorPoint): boolean {
  const lead = distance(candidate.anchor, player) - distance(best.anchor, player);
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
