import type { HudZoneName, HudZoneState } from '@netverse/ui/react';
import type { ShopState } from '../state/shop-slice.ts';

export type PlayerMode = 'walking' | 'seated' | 'interacting';
export type ZoneStates = Readonly<Record<HudZoneName, HudZoneState>>;
export type EscapeTarget = 'none' | 'overlay' | 'state-bar';

export const HUD_ZONE_NAMES = [
  'status',
  'context-action',
  'launcher',
  'state-bar',
  'notices',
] as const satisfies readonly HudZoneName[];

export const ZONES_BY_MODE: Readonly<Record<PlayerMode, readonly HudZoneName[]>> = {
  walking: ['status', 'context-action', 'launcher', 'notices'],
  seated: ['status', 'launcher', 'state-bar', 'notices'],
  interacting: ['status', 'context-action', 'launcher', 'state-bar', 'notices'],
};

const STATES_BY_MODE = Object.fromEntries(
  Object.entries(ZONES_BY_MODE).map(([mode, shown]) => [
    mode,
    Object.fromEntries(
      HUD_ZONE_NAMES.map((zone) => [zone, shown.includes(zone) ? 'expanded' : 'hidden']),
    ),
  ]),
) as Record<PlayerMode, ZoneStates>;

export function zoneStates(mode: PlayerMode): ZoneStates {
  return STATES_BY_MODE[mode];
}

export function playerModeOf(shop: Pick<ShopState, 'scene' | 'seating' | 'session'>): PlayerMode {
  const { scene, seating, session } = shop;
  const atMachine = Boolean(scene.seatReady && session && seating.seated === session.seatId);
  return atMachine ? 'seated' : 'walking';
}

export function escapeTarget({
  claimed,
  overlayOpen,
  zones,
}: {
  claimed: boolean;
  overlayOpen: boolean;
  zones: ZoneStates;
}): EscapeTarget {
  if (claimed) return 'none';
  if (overlayOpen) return 'overlay';
  return zones['state-bar'] === 'hidden' ? 'none' : 'state-bar';
}

export function hasOpenOverlay(root: ParentNode): boolean {
  return Boolean(root.querySelector('dialog[open], [aria-modal="true"]'));
}
