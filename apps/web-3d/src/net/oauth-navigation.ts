import { ApiError } from './api-request.ts';
import { identityApi, type OAuthProvider } from './identity-api.ts';

const ATTEMPT = 'netverse.identity.oauth-attempt';

const PROVIDER_ORIGINS: Record<OAuthProvider, string> = {
  GOOGLE: 'https://accounts.google.com',
  GITHUB: 'https://github.com',
};

export async function openOAuth(provider: OAuthProvider): Promise<void> {
  redirectToOAuth(provider, (await identityApi.oauthStart(provider)).url);
}

export function redirectToOAuth(provider: OAuthProvider, url: string): void {
  const destination = new URL(url);
  const state = destination.searchParams.get('state');
  if (destination.origin !== PROVIDER_ORIGINS[provider] || !state) {
    throw new ApiError('IDENTITY.SOCIAL_CREDENTIAL_INVALID');
  }
  sessionStorage.setItem(ATTEMPT, state);
  window.location.assign(destination.href);
}

export function takeOAuthCallback(): { state: string; credential: string } | 'cancelled' | null {
  const url = new URL(window.location.href);
  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  if (!code && !error) return null;
  for (const key of [
    'state',
    'code',
    'error',
    'error_description',
    'scope',
    'authuser',
    'prompt',
    'hd',
  ]) {
    url.searchParams.delete(key);
  }
  window.history.replaceState(window.history.state, '', url);
  const expected = sessionStorage.getItem(ATTEMPT);
  sessionStorage.removeItem(ATTEMPT);
  if (!state || state !== expected) throw new ApiError('IDENTITY.SOCIAL_CREDENTIAL_INVALID');
  if (error === 'access_denied') return 'cancelled';
  if (error || !code) throw new ApiError('IDENTITY.SOCIAL_CREDENTIAL_INVALID');
  return { state, credential: code };
}
