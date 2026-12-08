import { Injectable } from '@nestjs/common';
import { createRemoteJWKSet, errors as joseErrors, JWTPayload, jwtVerify } from 'jose';
import { AppConfig } from '../../../config/app-config';
import { fetchProviderJson } from './social-http';
import {
  SocialCredential,
  SocialCredentialRejected,
  SocialProfile,
  SocialProviderAdapter,
  SocialProviderName,
} from './social-provider';

function asVerified(claim: unknown): boolean {
  return claim === true || claim === 'true';
}

abstract class IdTokenProvider implements SocialProviderAdapter {
  abstract readonly name: SocialProviderName;
  protected abstract readonly clientIds: string[];
  protected abstract readonly issuers: string[];
  protected abstract readonly keySet: ReturnType<typeof createRemoteJWKSet>;

  isEnabled(): boolean {
    return this.clientIds.length > 0;
  }

  verify({ credential }: SocialCredential): Promise<SocialProfile> {
    return this.verifyToken(credential, this.clientIds);
  }

  protected async verifyToken(
    credential: string,
    audience: string | string[],
    nonce?: string,
  ): Promise<SocialProfile> {
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(credential, this.keySet, {
        issuer: this.issuers,
        audience,
        requiredClaims: ['sub', 'exp'],
      }));
    } catch (error) {
      if (error instanceof joseErrors.JOSEError && !(error instanceof joseErrors.JWKSTimeout)) {
        throw new SocialCredentialRejected(error.code);
      }
      throw error;
    }
    if (nonce !== undefined && payload.nonce !== nonce) {
      throw new SocialCredentialRejected('google nonce mismatch');
    }
    const email = typeof payload.email === 'string' ? payload.email : null;
    const emailVerified = asVerified(payload.email_verified);
    return {
      subject: payload.sub as string,
      email,
      emailVerified,
      ...(this.name === 'GOOGLE' && {
        recoveryEmailVerified: Boolean(
          emailVerified &&
          email &&
          (email.toLowerCase().endsWith('@gmail.com') ||
            (typeof payload.hd === 'string' && payload.hd.length > 0)),
        ),
      }),
      displayName: typeof payload.name === 'string' ? payload.name : null,
      avatarUrl: typeof payload.picture === 'string' ? payload.picture : null,
    };
  }
}

@Injectable()
export class GoogleProvider extends IdTokenProvider {
  readonly name = 'GOOGLE' as const;
  protected readonly clientIds: string[];
  protected readonly issuers: string[];
  protected readonly keySet: ReturnType<typeof createRemoteJWKSet>;

  constructor(private readonly config: AppConfig) {
    super();
    this.clientIds = config.social.google.clientIds;
    this.issuers = config.social.google.issuers;
    this.keySet = createRemoteJWKSet(new URL(config.social.google.jwksUrl));
  }

  override async verify(input: SocialCredential): Promise<SocialProfile> {
    if (!input.browserExchange) return super.verify(input);
    const [clientId] = this.clientIds;
    const { clientSecret, oauthUrl } = this.config.social.google;
    if (!clientId || !clientSecret || !input.redirectUri) {
      throw new SocialCredentialRejected('google browser exchange is unavailable');
    }
    const response = await fetchProviderJson<{ id_token?: string }>(oauthUrl, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: input.credential,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: input.redirectUri,
        code_verifier: input.browserExchange.verifier,
      }),
    });
    if (!response.ok || !response.body.id_token) {
      throw new SocialCredentialRejected('google rejected the code');
    }
    return this.verifyToken(response.body.id_token, clientId, input.browserExchange.nonce);
  }
}

@Injectable()
export class AppleProvider extends IdTokenProvider {
  readonly name = 'APPLE' as const;
  protected readonly clientIds: string[];
  protected readonly issuers: string[];
  protected readonly keySet: ReturnType<typeof createRemoteJWKSet>;

  constructor(config: AppConfig) {
    super();
    this.clientIds = config.social.apple.clientIds;
    this.issuers = [config.social.apple.issuer];
    this.keySet = createRemoteJWKSet(new URL(config.social.apple.jwksUrl));
  }
}
