import { ApiError } from '../net/api-request.ts';
import type { PublicPlayer } from '../types/player.ts';

export type ProfileLookup = { profile: PublicPlayer } | { error: unknown };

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
  const code = lookup.error instanceof ApiError ? lookup.error.code : null;
  if (code === 'IDENTITY.PLAYER_LOCKED') return { kind: 'locked' };
  if (code === 'IDENTITY.PLAYER_NOT_FOUND') return { kind: 'missing' };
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
