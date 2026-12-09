import type { AccountProfile, OAuthProvider } from '../types/account.ts';
export type { AccountProfile, OAuthProvider } from '../types/account.ts';
import { ApiError, apiRequest } from './api-request.ts';
import { browserIdentity } from './browser-instance.ts';
import type { AvatarChoice, AvatarPreset, PublicPlayer } from '../types/player.ts';
import type { UsernameAvailability } from '../types/username.ts';

const BASE = '/api/identity/v1';

type TokenPair = { accessToken: string; refreshToken: string; expiresIn: number };
export type BrowserToken = {
  sessionId: string;
  accessToken: string;
  expiresIn: number;
  revocationProof?: string;
};

function request<T>(
  path: string,
  body?: object,
  accessToken?: string,
  method?: 'PUT' | 'PATCH',
): Promise<T> {
  return apiRequest(`${BASE}/${path}`, { body, accessToken, method });
}

function requireProof<T extends { revocationProof?: string }>(result: T): T {
  if (typeof result.revocationProof !== 'string' || result.revocationProof.length === 0)
    throw new ApiError('CLIENT.UNAVAILABLE');
  return result;
}

function requireBootstrap<T extends { revocationProof?: string; rotationPending?: boolean }>(
  result: T,
): T {
  requireProof(result);
  if (typeof result.rotationPending !== 'boolean') throw new ApiError('CLIENT.UNAVAILABLE');
  return result;
}

export type OAuthResult =
  { status: 'confirmation-required' | 'linked' } | { status: 'signed-in'; session: BrowserToken };

async function browserOAuth<T>(path: string, body: object, csrfToken?: string): Promise<T> {
  return apiRequest<T>(`${BASE}/auth/browser/oauth/${path}`, {
    body,
    browserSession: true,
    browserId: await browserIdentity.get(),
    csrfToken,
  });
}

export const identityApi = {
  oauthProviders: () => request<{ providers: OAuthProvider[] }>('auth/browser/oauth/providers'),
  oauthStart: (provider: OAuthProvider) => browserOAuth<{ url: string }>(`start/${provider}`, {}),
  oauthLink: async (provider: OAuthProvider, accessToken: string, csrfToken: string) =>
    apiRequest<{ url: string }>(`${BASE}/auth/browser/oauth/link/${provider}`, {
      body: {},
      browserSession: true,
      browserId: await browserIdentity.get(),
      csrfToken,
      accessToken,
    }),
  oauthComplete: (state: string, credential: string) =>
    browserOAuth<OAuthResult>('complete', { state, credential }),
  oauthCode: (state: string) => browserOAuth('confirmation-code', { state }),
  oauthConfirm: (state: string, proof: { password: string } | { code: string }) =>
    browserOAuth<OAuthResult>('confirm', { state, ...proof }),

  linkedProviders: (accessToken: string) =>
    request<{ identities: { provider: string }[] }>('me/identities', undefined, accessToken),
  unlinkProvider: (accessToken: string, provider: OAuthProvider) =>
    apiRequest<void>(`${BASE}/me/identities/${provider}`, {
      method: 'DELETE',
      accessToken,
      acceptsNoContent: true,
    }),
  requestEmail: (accessToken: string, email: string) => request('me/email', { email }, accessToken),
  verifyEmailChange: (accessToken: string, email: string, code: string) =>
    request('me/email/verify', { email, code }, accessToken),
  changePassword: (accessToken: string, currentPassword: string, newPassword: string) =>
    request('me/password', { currentPassword, newPassword }, accessToken),
  requestPasswordSetup: (accessToken: string) => request('me/password/setup-code', {}, accessToken),
  setupPassword: (accessToken: string, code: string, newPassword: string) =>
    request('me/password/setup', { code, newPassword }, accessToken),
  browserLogin: async (email: string, password: string) =>
    apiRequest<BrowserToken>(`${BASE}/auth/browser/login`, {
      body: { email, password },
      browserSession: true,
      browserId: await browserIdentity.get(),
    }).then(requireProof),
  browserCsrf: () =>
    apiRequest<{
      sessionId: string;
      csrfToken: string;
      revocationProof?: string;
      rotationPending?: boolean;
    }>(`${BASE}/auth/browser/csrf`, {
      body: {},
      browserSession: true,
    }).then(requireBootstrap),
  browserRefresh: (csrfToken: string) =>
    apiRequest<BrowserToken>(`${BASE}/auth/browser/refresh`, {
      body: {},
      browserSession: true,
      csrfToken,
    }).then(requireProof),
  browserLogout: (csrfToken: string) =>
    apiRequest(`${BASE}/auth/browser/logout`, { body: {}, browserSession: true, csrfToken }),
  browserRevoke: (proof: string) =>
    apiRequest(`${BASE}/auth/browser/revoke`, { body: { proof }, browserSession: true }),
  register: (email: string, password: string) => request('auth/register', { email, password }),
  verify: (email: string, code: string) => request('auth/verify-email', { email, code }),
  resend: (email: string) => request('auth/resend-verification', { email }),
  login: (email: string, password: string) => request<TokenPair>('auth/login', { email, password }),
  forgot: (email: string) => request('auth/password/forgot', { email }),
  reset: (email: string, code: string, newPassword: string) =>
    request('auth/password/reset', { email, code, newPassword }),
  refresh: (refreshToken: string) => request<TokenPair>('auth/refresh', { refreshToken }),
  logout: (refreshToken: string) => request('auth/logout', { refreshToken }),
  profile: (accessToken: string) => request<AccountProfile>('me', undefined, accessToken),
  usernameAvailability: (accessToken: string, username: string) =>
    request<UsernameAvailability>(
      `usernames/${encodeURIComponent(username)}/availability`,
      undefined,
      accessToken,
    ),
  setDisplayName: (accessToken: string, displayName: string) =>
    request<AccountProfile>('me', { displayName }, accessToken, 'PATCH'),
  setUsername: (accessToken: string, username: string) =>
    request<AccountProfile>('me/username', { username }, accessToken, 'PUT'),
  avatarPresets: (accessToken: string) =>
    request<{ presets: AvatarPreset[] }>('me/avatar/presets', undefined, accessToken),
  setAvatar: (accessToken: string, choice: AvatarChoice) =>
    request<AccountProfile>('me/avatar', choice, accessToken, 'PUT'),
  publicPlayer: (accessToken: string, player: string) =>
    request<PublicPlayer>(`players/${encodeURIComponent(player)}`, undefined, accessToken),
};
