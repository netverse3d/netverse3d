import { ForbiddenException, Injectable } from '@nestjs/common';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { AppConfig } from '../../../config/app-config';
import { LoginDto } from '../dto/identity-request.dto';
import { BrowserCsrfDto, BrowserTokenDto, TokenPairDto } from '../dto/identity-response.dto';
import { CredentialService } from './credential.service';
import { TokenService } from './token.service';

export const BROWSER_REFRESH_COOKIE = '__Host-nv-refresh';

export interface BrowserSessionResult {
  refreshToken: string;
  token: BrowserTokenDto;
}

@Injectable()
export class BrowserSecurityService {
  constructor(
    private readonly config: AppConfig,
    private readonly tokens: TokenService,
    private readonly credentials: CredentialService,
  ) {}

  async login(
    dto: LoginDto,
    browserId: string | undefined,
    cookie: string | undefined,
  ): Promise<BrowserSessionResult> {
    const browserHash = this.browserHash(browserId);
    const pair = await this.credentials.login(
      dto.email,
      dto.password,
      dto.tenantId ?? null,
      browserHash,
    );
    return this.finishLogin(pair, cookie);
  }

  browserHash(browserId: string | undefined): string {
    if (
      !browserId ||
      !/^[A-Za-z0-9_-]{43}$/.test(browserId) ||
      Buffer.from(browserId, 'base64url').toString('base64url') !== browserId
    )
      throw new ForbiddenException();
    return createHash('sha256').update(browserId).digest('hex');
  }

  async finishLogin(pair: TokenPairDto, cookie: string | undefined): Promise<BrowserSessionResult> {
    const previous = this.refreshCookie(cookie);
    if (previous) await this.tokens.revokeByRefreshToken(previous);
    return this.deliver(pair);
  }

  async bootstrap(cookie: string | undefined): Promise<BrowserCsrfDto> {
    const state = await this.tokens.browserSessionState(this.refreshCookie(cookie), false, true);
    return {
      ...state,
      csrfToken: this.csrf(state.sessionId),
      revocationProof: this.proof(state.sessionId),
    };
  }

  async revoke(proofValue: string): Promise<void> {
    const proof = this.verifyProof(proofValue);
    if (proof.expired) {
      if (!(await this.tokens.browserSessionInactive(proof.sessionId)))
        throw new ForbiddenException();
    } else {
      await this.tokens.revokeBrowserSession(proof.sessionId);
    }
  }

  async refresh(
    cookie: string | undefined,
    csrf: string | undefined,
  ): Promise<BrowserSessionResult> {
    return this.deliver(await this.tokens.refresh(await this.authorize(cookie, csrf, true)));
  }

  async logout(cookie: string | undefined, csrf: string | undefined): Promise<void> {
    await this.tokens.revokeByRefreshToken(await this.authorize(cookie, csrf, true));
  }

  private async deliver(pair: TokenPairDto): Promise<BrowserSessionResult> {
    const sessionId = await this.tokens.browserSessionId(pair.refreshToken);
    return {
      refreshToken: pair.refreshToken,
      token: {
        sessionId,
        revocationProof: this.proof(sessionId),
        accessToken: pair.accessToken,
        tokenType: pair.tokenType,
        expiresIn: pair.expiresIn,
        tenantId: pair.tenantId,
      },
    };
  }

  checkOrigin(origin: string | undefined, marker: string | undefined): void {
    if (
      !this.config.browser.enabled ||
      !this.config.browser.csrfSecret ||
      origin !== this.config.browser.origin ||
      marker !== '1'
    ) {
      throw new ForbiddenException();
    }
  }

  refreshCookie(header: string | undefined): string {
    const cookies = (header ?? '')
      .split(';')
      .map((part) => part.trim())
      .filter((part) => part.startsWith(`${BROWSER_REFRESH_COOKIE}=`));
    if (cookies.length !== 1) return '';
    return cookies[0]?.slice(BROWSER_REFRESH_COOKIE.length + 1) ?? '';
  }

  csrf(sessionId: string): string {
    return createHmac('sha256', this.config.browser.csrfSecret as string)
      .update(sessionId)
      .digest('base64url');
  }

  proof(sessionId: string): string {
    const expires = Math.floor(Date.now() / 1000) + this.config.tokens.refreshTtlDays * 86400;
    const payload = `${sessionId}.${expires}`;
    const signature = createHmac('sha256', this.config.browser.csrfSecret as string)
      .update(`revoke:${payload}`)
      .digest('base64url');
    return `${payload}.${signature}`;
  }

  verifyProof(proof: string): { sessionId: string; expired: boolean } {
    const parts = proof.split('.');
    const [sessionId, expires, signature] = parts;
    if (
      parts.length !== 3 ||
      !sessionId ||
      !expires ||
      !signature ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId) ||
      !/^\d{1,12}$/.test(expires)
    )
      throw new ForbiddenException();
    const actual = Buffer.from(signature);
    const secrets = [this.config.browser.csrfSecret, this.config.browser.previousCsrfSecret];
    const valid = secrets
      .filter((secret): secret is string => Boolean(secret))
      .some((secret) => {
        const expected = Buffer.from(
          createHmac('sha256', secret).update(`revoke:${sessionId}.${expires}`).digest('base64url'),
        );
        return expected.length === actual.length && timingSafeEqual(expected, actual);
      });
    if (!valid) throw new ForbiddenException();
    return { sessionId, expired: Number(expires) <= Math.floor(Date.now() / 1000) };
  }

  async authorize(
    header: string | undefined,
    supplied: string | undefined,
    allowUsed = false,
  ): Promise<string> {
    const refresh = this.refreshCookie(header);
    const sessionId = await this.tokens.browserSessionId(refresh, allowUsed);
    const expected = Buffer.from(this.csrf(sessionId));
    const actual = Buffer.from(supplied ?? '');
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
      throw new ForbiddenException();
    return refresh;
  }
}
