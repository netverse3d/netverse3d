import { Body, Controller, ForbiddenException, Headers, HttpCode, Post, Res } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, AuthThrottle, Public } from '@netverse/nest-kit';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { Response } from 'express';
import { AppConfig } from '../../../config/app-config';
import { BrowserRevocationDto, LoginDto } from '../dto/identity-request.dto';
import {
  AcceptedDto,
  BrowserCsrfDto,
  BrowserTokenDto,
  TokenPairDto,
} from '../dto/identity-response.dto';
import { CredentialService } from '../services/credential.service';
import { TokenService } from '../services/token.service';

const COOKIE = '__Host-nv-refresh';

@ApiTags('browser-auth')
@ApiHeader({ name: 'Origin', required: true })
@ApiHeader({ name: 'X-Netverse-Request', required: true })
@Controller('auth/browser')
export class BrowserAuthController {
  constructor(
    private readonly config: AppConfig,
    private readonly credentials: CredentialService,
    private readonly tokens: TokenService,
  ) {}

  private checkOrigin(
    origin: string | undefined,
    marker: string | undefined,
    response: Response,
  ): void {
    response.setHeader('Cache-Control', 'no-store');
    if (
      !this.config.browser.enabled ||
      !this.config.browser.csrfSecret ||
      origin !== this.config.browser.origin ||
      marker !== '1'
    ) {
      throw new ForbiddenException();
    }
  }

  private refreshCookie(header: string | undefined): string {
    const cookies = (header ?? '')
      .split(';')
      .map((part) => part.trim())
      .filter((part) => part.startsWith(`${COOKIE}=`));
    if (cookies.length !== 1) return '';
    return cookies[0]?.slice(COOKIE.length + 1) ?? '';
  }

  private csrf(sessionId: string): string {
    return createHmac('sha256', this.config.browser.csrfSecret as string)
      .update(sessionId)
      .digest('base64url');
  }

  private proof(sessionId: string): string {
    const expires = Math.floor(Date.now() / 1000) + this.config.tokens.refreshTtlDays * 86400;
    const payload = `${sessionId}.${expires}`;
    const signature = createHmac('sha256', this.config.browser.csrfSecret as string)
      .update(`revoke:${payload}`)
      .digest('base64url');
    return `${payload}.${signature}`;
  }

  private verifyProof(proof: string): { sessionId: string; expired: boolean } {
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

  private async authorize(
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

  private async deliver(pair: TokenPairDto, response: Response): Promise<BrowserTokenDto> {
    const sessionId = await this.tokens.browserSessionId(pair.refreshToken);
    response.cookie(COOKIE, pair.refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: this.config.tokens.refreshTtlDays * 86_400_000,
    });
    return {
      sessionId,
      revocationProof: this.proof(sessionId),
      accessToken: pair.accessToken,
      tokenType: pair.tokenType,
      expiresIn: pair.expiresIn,
      tenantId: pair.tenantId,
    };
  }

  @Post('login')
  @HttpCode(200)
  @Public()
  @AuthThrottle()
  @ApiOperation({ summary: 'Sign in and set the browser refresh cookie' })
  @ApiHeader({ name: 'X-Netverse-Browser', required: true })
  @ApiEnvelope(BrowserTokenDto)
  async login(
    @Body() dto: LoginDto,
    @Headers('origin') origin: string | undefined,
    @Headers('x-netverse-request') marker: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Headers('x-netverse-browser') browserId: string | undefined,
    @Headers('content-type') contentType: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BrowserTokenDto> {
    this.checkOrigin(origin, marker, response);
    if (contentType?.split(';')[0]?.trim().toLowerCase() !== 'application/json')
      throw new ForbiddenException();
    if (
      !browserId ||
      !/^[A-Za-z0-9_-]{43}$/.test(browserId) ||
      Buffer.from(browserId, 'base64url').toString('base64url') !== browserId
    )
      throw new ForbiddenException();
    const browserHash = createHash('sha256').update(browserId).digest('hex');
    const pair = await this.credentials.login(
      dto.email,
      dto.password,
      dto.tenantId ?? null,
      browserHash,
    );
    const previous = this.refreshCookie(cookie);
    if (previous) await this.tokens.revokeByRefreshToken(previous);
    return this.deliver(pair, response);
  }

  @Post('csrf')
  @HttpCode(200)
  @Public()
  @AuthThrottle()
  @ApiHeader({ name: 'Cookie', required: true })
  @ApiOperation({ summary: 'Bootstrap a CSRF token for the browser session' })
  @ApiEnvelope(BrowserCsrfDto)
  async bootstrap(
    @Headers('origin') origin: string | undefined,
    @Headers('x-netverse-request') marker: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BrowserCsrfDto> {
    this.checkOrigin(origin, marker, response);
    const state = await this.tokens.browserSessionState(this.refreshCookie(cookie), false, true);
    return {
      ...state,
      csrfToken: this.csrf(state.sessionId),
      revocationProof: this.proof(state.sessionId),
    };
  }

  @Post('revoke')
  @HttpCode(200)
  @Public()
  @AuthThrottle()
  @ApiOperation({ summary: 'Revoke a browser session using its revocation proof' })
  @ApiEnvelope(AcceptedDto)
  async revoke(
    @Body() dto: BrowserRevocationDto,
    @Headers('origin') origin: string | undefined,
    @Headers('x-netverse-request') marker: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AcceptedDto> {
    this.checkOrigin(origin, marker, response);
    const proof = this.verifyProof(dto.proof);
    if (proof.expired) {
      if (!(await this.tokens.browserSessionInactive(proof.sessionId)))
        throw new ForbiddenException();
    } else {
      await this.tokens.revokeBrowserSession(proof.sessionId);
    }
    return { accepted: true };
  }

  @Post('refresh')
  @HttpCode(200)
  @Public()
  @AuthThrottle()
  @ApiHeader({ name: 'Cookie', required: true })
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Rotate the browser refresh cookie' })
  @ApiEnvelope(BrowserTokenDto)
  async refresh(
    @Headers('origin') origin: string | undefined,
    @Headers('x-netverse-request') marker: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Headers('x-csrf-token') csrf: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BrowserTokenDto> {
    this.checkOrigin(origin, marker, response);
    return this.deliver(
      await this.tokens.refresh(await this.authorize(cookie, csrf, true)),
      response,
    );
  }

  @Post('logout')
  @HttpCode(200)
  @Public()
  @AuthThrottle()
  @ApiHeader({ name: 'Cookie', required: true })
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Revoke the browser session and clear its cookie' })
  @ApiEnvelope(AcceptedDto)
  async logout(
    @Headers('origin') origin: string | undefined,
    @Headers('x-netverse-request') marker: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Headers('x-csrf-token') csrf: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AcceptedDto> {
    this.checkOrigin(origin, marker, response);
    await this.tokens.revokeByRefreshToken(await this.authorize(cookie, csrf, true));
    response.clearCookie(COOKIE, { httpOnly: true, secure: true, sameSite: 'strict', path: '/' });
    return { accepted: true };
  }
}
