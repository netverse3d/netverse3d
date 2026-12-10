import type { FloorPoint } from '@netverse/game-shared/movement';
import { floorDistance, type ActionPoint } from './interactions.ts';
import { USE_KEY } from './input.ts';

export const PERSON_REACH = 1.5;

export interface NearbyPerson extends FloorPoint {
  readonly playerId: string;
  readonly account: boolean;
}

export function personActions(people: readonly NearbyPerson[]): ActionPoint[] {
  return people.map((person) => ({
    id: `person:${person.playerId}`,
    target: person.playerId,
    label: 'interact',
    key: USE_KEY,
    enabled: person.account,
    anchor: { x: person.x, z: person.z },
    reaches: (player) => floorDistance(player, person) <= PERSON_REACH,
  }));
}

export function roundedDistance(from: FloorPoint, to: FloorPoint): number {
  const meters = floorDistance(from, to);
  return meters < 1 ? 0 : Math.round(meters);
}

export function distancesFrom(
  me: FloorPoint,
  people: readonly (FloorPoint & { readonly playerId: string })[],
): Record<string, number> {
  return Object.fromEntries(people.map((person) => [person.playerId, roundedDistance(me, person)]));
}
