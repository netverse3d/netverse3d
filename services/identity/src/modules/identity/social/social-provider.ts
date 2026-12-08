export const SOCIAL_PROVIDERS = ['GOOGLE', 'FACEBOOK', 'APPLE', 'ZALO', 'GITHUB'] as const;

export const BROWSER_OAUTH_PROVIDERS = ['GOOGLE', 'GITHUB'] as const;

export type BrowserOAuthProvider = (typeof BROWSER_OAUTH_PROVIDERS)[number];

export function usesBrowserOAuth(provider: string): provider is BrowserOAuthProvider {
  return provider === 'GOOGLE' || provider === 'GITHUB';
}

export type SocialProviderName = (typeof SOCIAL_PROVIDERS)[number];

export interface SocialCredential {
  credential: string;
  redirectUri?: string;
  browserExchange?: { verifier: string; nonce: string };
}

export interface SocialProfile {
  subject: string;
  email: string | null;
  emailVerified: boolean;
  recoveryEmailVerified?: boolean;
  displayName: string | null;
  avatarUrl: string | null;
}

export class SocialCredentialRejected extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'SocialCredentialRejected';
  }
}

export interface SocialProviderAdapter {
  readonly name: SocialProviderName;
  isEnabled(): boolean;
  verify(input: SocialCredential): Promise<SocialProfile>;
}
