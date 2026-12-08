import type { HudZoneName, HudZoneState } from '@netverse/ui/react';
import { HUD_ZONE_NAMES, type ZoneStates } from './hud-zones.ts';

export type HudVisibility = {
  preferences: Partial<ZoneStates>;
  hidden: boolean;
  hasAction: boolean;
  hasSession: boolean;
  hasErrors: boolean;
};

export type SceneTouch = { id: number; x: number; y: number; moved: boolean };

export function isHudZoneLocked(zone: HudZoneName, visibility: HudVisibility): boolean {
  return (
    (zone === 'context-action' && visibility.hasAction) ||
    (zone === 'state-bar' && visibility.hasSession) ||
    (zone === 'notices' && visibility.hasErrors)
  );
}

export function isHudZoneAvailable(
  zone: HudZoneName,
  base: ZoneStates,
  visibility: HudVisibility,
): boolean {
  if (zone === 'context-action') return visibility.hasAction;
  return base[zone] !== 'hidden' || isHudZoneLocked(zone, visibility);
}

export function effectiveHudZones(base: ZoneStates, visibility: HudVisibility): ZoneStates {
  return Object.fromEntries(
    HUD_ZONE_NAMES.map((zone) => {
      if (!isHudZoneAvailable(zone, base, visibility)) return [zone, 'hidden'];
      const requested = visibility.hidden ? 'hidden' : (visibility.preferences[zone] ?? base[zone]);
      const locked = isHudZoneLocked(zone, visibility);
      return [zone, requested === 'hidden' && locked ? 'compact' : requested];
    }),
  ) as ZoneStates;
}

export function nextHudZoneState(state: HudZoneState, locked: boolean): HudZoneState {
  if (state === 'expanded') return 'compact';
  if (state === 'compact' && !locked) return 'hidden';
  return 'expanded';
}

export function sceneTap(touch: SceneTouch, id: number, x: number, y: number): boolean {
  return !touch.moved && touch.id === id && touch.x === x && touch.y === y;
}
