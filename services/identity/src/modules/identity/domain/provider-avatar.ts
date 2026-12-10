export const DEFAULT_PROVIDER_AVATAR_ORIGINS = [
  'https://lh3.googleusercontent.com',
  'https://lh4.googleusercontent.com',
  'https://lh5.googleusercontent.com',
  'https://lh6.googleusercontent.com',
  'https://avatars.githubusercontent.com',
];

export const PROVIDER_AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const PROVIDER_AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const PROVIDER_AVATAR_MAX_ATTEMPTS = 5;

export function isAllowedProviderAvatar(raw: string, origins: readonly string[]): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  return !url.username && !url.password && origins.includes(url.origin);
}
