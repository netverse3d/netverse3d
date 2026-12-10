import type { FakeResident } from './fake-room.ts';

export const FAKE_PEOPLE = {
  first: '0d6f4f0a-5a3b-4c1e-9b2a-7e1c0f3a5b01',
  second: '0d6f4f0a-5a3b-4c1e-9b2a-7e1c0f3a5b02',
  locked: '0d6f4f0a-5a3b-4c1e-9b2a-7e1c0f3a5b03',
  missing: '0d6f4f0a-5a3b-4c1e-9b2a-7e1c0f3a5b04',
  guest: 'guest-fixture1',
} as const;

const PLACES: readonly { id: string; forward: number; side: number }[] = [
  { id: FAKE_PEOPLE.first, forward: 1.4, side: -1.1 },
  { id: FAKE_PEOPLE.second, forward: 1.4, side: 1.1 },
  { id: FAKE_PEOPLE.locked, forward: 2.6, side: -1.1 },
  { id: FAKE_PEOPLE.missing, forward: 2.6, side: 1.1 },
  { id: FAKE_PEOPLE.guest, forward: 3.6, side: 0 },
];

export function fakeResidents(entrance: { x: number; z: number; yaw: number }): FakeResident[] {
  const ahead = { x: Math.sin(entrance.yaw), z: Math.cos(entrance.yaw) };
  const right = { x: Math.cos(entrance.yaw), z: -Math.sin(entrance.yaw) };
  return PLACES.map(({ id, forward, side }) => ({
    playerId: id,
    x: entrance.x + ahead.x * forward + right.x * side,
    z: entrance.z + ahead.z * forward + right.z * side,
    yaw: entrance.yaw + Math.PI,
  }));
}

export function residentsBehindFarWall(entrance: {
  x: number;
  z: number;
  yaw: number;
}): FakeResident[] {
  const ahead = { x: Math.sin(entrance.yaw), z: Math.cos(entrance.yaw) };
  const fromCentre = entrance.x * ahead.x + entrance.z * ahead.z;
  const beyondFarWall = -2 * fromCentre + 4;
  return [
    {
      playerId: FAKE_PEOPLE.first,
      x: entrance.x + ahead.x * beyondFarWall,
      z: entrance.z + ahead.z * beyondFarWall,
      yaw: entrance.yaw + Math.PI,
    },
  ];
}
