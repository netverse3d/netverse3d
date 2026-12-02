import { ApiError, apiRequest } from './api-request.ts';
import { browserIdentity } from './browser-instance.ts';

const BASE = '/api/identity/v1';

type TokenPair = { accessToken: string; refreshToken: string; expiresIn: number };
export type BrowserToken = {
  sessionId: string;
  accessToken: string;
  expiresIn: number;
  revocationProof?: string;
};
export type AccountProfile = { id: string; email: string | null; displayName: string | null };

function request<T>(path: string, body?: object, accessToken?: string): Promise<T> {
  return apiRequest(`${BASE}/${path}`, { body, accessToken });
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

export const identityApi = {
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
  register: (email: string, password: string, displayName: string) =>
    request('auth/register', { email, password, ...(displayName ? { displayName } : {}) }),
  verify: (email: string, code: string) => request('auth/verify-email', { email, code }),
  resend: (email: string) => request('auth/resend-verification', { email }),
  login: (email: string, password: string) => request<TokenPair>('auth/login', { email, password }),
  forgot: (email: string) => request('auth/password/forgot', { email }),
  reset: (email: string, code: string, newPassword: string) =>
    request('auth/password/reset', { email, code, newPassword }),
  refresh: (refreshToken: string) => request<TokenPair>('auth/refresh', { refreshToken }),
  logout: (refreshToken: string) => request('auth/logout', { refreshToken }),
  profile: (accessToken: string) => request<AccountProfile>('me', undefined, accessToken),
};
