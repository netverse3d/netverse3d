import type { HudZoneName, HudZoneState } from '@netverse/ui/react';
import type { NearbyAction, ShopState } from '../state/shop-slice.ts';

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

function statesFor(action: boolean): Record<PlayerMode, ZoneStates> {
  return Object.fromEntries(
    Object.entries(ZONES_BY_MODE).map(([mode, shown]) => [
      mode,
      Object.fromEntries(
        HUD_ZONE_NAMES.map((zone) => [
          zone,
          shown.includes(zone) && (action || zone !== 'context-action') ? 'expanded' : 'hidden',
        ]),
      ),
    ]),
  ) as Record<PlayerMode, ZoneStates>;
}

const STATES_WITH_ACTION = statesFor(true);
const STATES_WITHOUT_ACTION = statesFor(false);

export function zoneStates(
  mode: PlayerMode,
  { action = true }: { action?: boolean } = {},
): ZoneStates {
  return (action ? STATES_WITH_ACTION : STATES_WITHOUT_ACTION)[mode];
}

export function playerModeOf(shop: Pick<ShopState, 'scene' | 'seating' | 'session'>): PlayerMode {
  const { scene, seating, session } = shop;
  if (!session || seating.seated !== session.seatId) return 'walking';
  return scene.seatReady ? 'seated' : 'interacting';
}

export function contextActionOf(
  shop: Pick<ShopState, 'scene' | 'seating' | 'nearbyAction' | 'rentalConfirmation'>,
): NearbyAction | null {
  const { scene, seating, nearbyAction, rentalConfirmation } = shop;
  if (!nearbyAction || !scene.ready || rentalConfirmation) return null;
  if (nearbyAction.label === 'sit' && (!seating.available || seating.seated !== null)) return null;
  return nearbyAction;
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
