import type { UsernameAvailability } from '../types/username.ts';

const USERNAME_PATTERN = /^[a-z][a-z0-9._]{2,19}$/;

export type UsernameReason = NonNullable<UsernameAvailability['reason']>;

export type UsernameCheck =
  | { kind: 'empty' }
  | { kind: 'invalid' }
  | { kind: 'checking'; username: string }
  | { kind: 'available'; username: string }
  | { kind: 'unavailable'; username: string; reason: UsernameReason };

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function localCheck(raw: string): UsernameCheck {
  const username = normalizeUsername(raw);
  if (username === '') return { kind: 'empty' };
  if (!USERNAME_PATTERN.test(username)) return { kind: 'invalid' };
  return { kind: 'checking', username };
}

export function fromAvailability(result: UsernameAvailability): UsernameCheck {
  if (result.available) return { kind: 'available', username: result.username };
  return { kind: 'unavailable', username: result.username, reason: result.reason ?? 'invalid' };
}

const USERNAME_MAX = 20;
const SUGGESTION_ATTEMPTS = 5;

export function suggestUsername(displayName: string): string {
  const words = displayName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const joined = words.join('.').replace(/^[^a-z]+/, '');
  const cut = joined.slice(0, USERNAME_MAX).replace(/[._]+$/, '');
  return USERNAME_PATTERN.test(cut) ? cut : '';
}

export function suggestionCandidates(base: string): string[] {
  if (!base) return [];
  return Array.from({ length: SUGGESTION_ATTEMPTS }, (_, index) => {
    if (index === 0) return base;
    const suffix = String(index + 1);
    return `${base.slice(0, USERNAME_MAX - suffix.length).replace(/[._]+$/, '')}${suffix}`;
  });
}
