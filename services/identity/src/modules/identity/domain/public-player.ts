import { normalizeUsername, usernameProblem } from './username';

const ACCOUNT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PlayerKey = { id: string } | { username: string };

export interface PublicPlayerSource {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: Date;
}

export interface PublicPlayer {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  joinedOn: string;
}

export type PublicPlayerLookup = { kind: 'profile'; profile: PublicPlayer } | { kind: 'locked' };

export function playerKey(raw: string): PlayerKey | null {
  const value = raw.trim();
  if (ACCOUNT_ID.test(value)) return { id: value.toLowerCase() };
  const username = normalizeUsername(value);
  return usernameProblem(username, []) === null ? { username } : null;
}

export function publicPlayer(source: PublicPlayerSource): PublicPlayerLookup {
  if (source.status === 'SUSPENDED') return { kind: 'locked' };
  return {
    kind: 'profile',
    profile: {
      id: source.id,
      username: source.username,
      displayName: source.displayName,
      avatarUrl: source.avatarUrl,
      joinedOn: source.createdAt.toISOString().slice(0, 10),
    },
  };
}
