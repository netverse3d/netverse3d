import type { ProfileLookup, PublicPlayer } from '../types/player.ts';

export type ProfileView =
  | { kind: 'guest' }
  | { kind: 'signed-out' }
  | { kind: 'loading' }
  | { kind: 'ready'; profile: PublicPlayer }
  | { kind: 'locked' }
  | { kind: 'missing' }
  | { kind: 'error' };

export function profileViewOf({
  account,
  signedIn,
  lookup,
}: {
  account: boolean;
  signedIn: boolean;
  lookup?: ProfileLookup;
}): ProfileView {
  if (!account) return { kind: 'guest' };
  if (!signedIn) return { kind: 'signed-out' };
  if (!lookup) return { kind: 'loading' };
  if ('profile' in lookup) return { kind: 'ready', profile: lookup.profile };
  if (lookup.error === 'locked') return { kind: 'locked' };
  if (lookup.error === 'missing') return { kind: 'missing' };
  return { kind: 'error' };
}

export function initialsOf(profile: Pick<PublicPlayer, 'displayName' | 'username'>): string {
  const words = (profile.displayName ?? '').trim().split(/\s+/).filter(Boolean);
  const source = words.length > 0 ? words : [profile.username ?? ''].filter(Boolean);
  return source
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toLocaleUpperCase('vi');
}

const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function joinedDateOf(profile: Pick<PublicPlayer, 'joinedOn'>): Date | null {
  const parts = CALENDAR_DAY.exec(profile.joinedOn);
  if (!parts) return null;
  const date = new Date(`${profile.joinedOn}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== profile.joinedOn
    ? null
    : date;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function daysSinceJoined(joined: Date, today: Date): number {
  const start = Date.UTC(joined.getUTCFullYear(), joined.getUTCMonth(), joined.getUTCDate());
  const end = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(1, Math.floor((end - start) / DAY_MS) + 1);
}

export interface IdentityText {
  readonly guest: string;
  readonly guestHandle: string;
  readonly player: string;
  readonly loadingName: string;
  readonly unknownHandle: string;
}

export interface PersonIdentity {
  readonly name: string;
  readonly handle: string;
  readonly profile: PublicPlayer | null;
}

export function personIdentityOf(
  person: { account: boolean },
  signedIn: boolean,
  lookup: ProfileLookup | undefined,
  text: IdentityText,
): PersonIdentity {
  if (!person.account) return { name: text.guest, handle: text.guestHandle, profile: null };
  const view = profileViewOf({ account: true, signedIn, lookup });
  if (view.kind === 'ready') {
    const { displayName, username } = view.profile;
    return {
      name: displayName ?? username ?? text.player,
      handle: username ? `@${username}` : '',
      profile: view.profile,
    };
  }
  if (view.kind === 'loading')
    return { name: text.player, handle: text.loadingName, profile: null };
  return { name: text.player, handle: text.unknownHandle, profile: null };
}
