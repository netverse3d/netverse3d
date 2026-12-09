const USERNAME_PATTERN = /^[a-z][a-z0-9._]{2,19}$/;

export type UsernameProblem = 'invalid' | 'reserved';

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function usernameProblem(
  username: string,
  reserved: readonly string[],
): UsernameProblem | null {
  if (!USERNAME_PATTERN.test(username)) return 'invalid';
  if (reserved.includes(username)) return 'reserved';
  return null;
}
