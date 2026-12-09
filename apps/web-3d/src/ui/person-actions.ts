import type { IconName } from '@netverse/ui/react';

export type PersonActionId = 'profile' | 'find' | 'chat' | 'friend';
export type PersonActionPlace = 'list' | 'nearby';

export interface PersonAction {
  readonly id: PersonActionId;
  readonly icon: IconName;
  readonly enabled: boolean;
}

const ACTIONS: readonly (PersonAction & {
  readonly guests: boolean;
  readonly places: readonly PersonActionPlace[];
})[] = [
  { id: 'profile', icon: 'profile', enabled: true, guests: false, places: ['list', 'nearby'] },
  { id: 'find', icon: 'locate', enabled: true, guests: true, places: ['list'] },
  { id: 'chat', icon: 'chat', enabled: false, guests: false, places: ['list', 'nearby'] },
  { id: 'friend', icon: 'userPlus', enabled: false, guests: false, places: ['list', 'nearby'] },
];

export function personActionsFor(target: {
  account: boolean;
  place: PersonActionPlace;
}): PersonAction[] {
  return ACTIONS.filter(
    (action) => action.places.includes(target.place) && (target.account || action.guests),
  ).map(({ id, icon, enabled }) => ({ id, icon, enabled }));
}
