import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Actor } from '@netverse/nest-kit';
import { ApiEnvelope, AuthThrottle, CurrentActor, Public } from '@netverse/nest-kit';
import type { Response } from 'express';
import { AppConfig } from '../../../config/app-config';
import { BrowserOAuthService } from '../services/browser-oauth.service';
import {
  BrowserOAuthCompleteDto,
  BrowserOAuthConfirmDto,
  BrowserOAuthProviderDto,
  BrowserOAuthStateDto,
  BrowserRevocationDto,
  LoginDto,
} from '../dto/identity-request.dto';
import {
  AcceptedDto,
  BrowserCsrfDto,
  BrowserOAuthDestinationDto,
  BrowserOAuthResultDto,
  BrowserTokenDto,
  ProvidersDto,
} from '../dto/identity-response.dto';
import {
  BROWSER_REFRESH_COOKIE,
  BrowserSecurityService,
} from '../services/browser-security.service';

function setRefreshCookie(response: Response, refreshToken: string, ttlDays: number): void {
  response.cookie(BROWSER_REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: ttlDays * 86_400_000,
  });
}

@ApiTags('browser-auth')
@ApiHeader({ name: 'Origin', required: true })
@ApiHeader({ name: 'X-Netverse-Request', required: true })
@Controller('auth/browser')
export class BrowserAuthController {
  constructor(
    private readonly config: AppConfig,
    private readonly security: BrowserSecurityService,
    private readonly oauth: BrowserOAuthService,
  ) {}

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
    response.setHeader('Cache-Control', 'no-store');
    this.security.checkOrigin(origin, marker);
    if (contentType?.split(';')[0]?.trim().toLowerCase() !== 'application/json')
      throw new ForbiddenException();
    const result = await this.security.login(dto, browserId, cookie);
    setRefreshCookie(response, result.refreshToken, this.config.tokens.refreshTtlDays);
    return result.token;
  }

  @Get('oauth/providers')
  @Public()
  @ApiEnvelope(ProvidersDto)
  @ApiOperation({ summary: 'List available browser OAuth providers' })
  oauthProviders(): ProvidersDto {
    return { providers: this.config.browser.enabled ? this.oauth.providers() : [] };
  }

  @Post('oauth/start/:provider')
  @HttpCode(200)
  @Public()
  @AuthThrottle()
  @ApiOperation({ summary: 'Start sign-in or linking with a browser OAuth provider' })
  @ApiEnvelope(BrowserOAuthDestinationDto)
  async oauthStart(
    @Param() { provider }: BrowserOAuthProviderDto,
    @Headers('origin') origin: string | undefined,
    @Headers('x-netverse-request') marker: string | undefined,
    @Headers('x-netverse-browser') browserId: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BrowserOAuthDestinationDto> {
    response.setHeader('Cache-Control', 'no-store');
    this.security.checkOrigin(origin, marker);
    return { url: await this.oauth.begin(provider, { browserId, cookie }) };
  }

  @Post('oauth/link/:provider')
  @HttpCode(200)
  @AuthThrottle()
  @ApiOperation({ summary: 'Start linking a browser OAuth provider to the signed-in account' })
  @ApiEnvelope(BrowserOAuthDestinationDto)
  async oauthLink(
    @Param() { provider }: BrowserOAuthProviderDto,
    @CurrentActor() actor: Actor,
    @Headers('origin') origin: string | undefined,
    @Headers('x-netverse-request') marker: string | undefined,
    @Headers('x-netverse-browser') browserId: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Headers('x-csrf-token') csrf: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BrowserOAuthDestinationDto> {
    response.setHeader('Cache-Control', 'no-store');
    this.security.checkOrigin(origin, marker);
    return {
      url: await this.oauth.begin(
        provider,
        { browserId, cookie },
        { csrf, sessionId: actor.sessionId },
      ),
    };
  }

  @Post('oauth/complete')
  @HttpCode(200)
  @Public()
  @AuthThrottle()
  @ApiOperation({ summary: 'Complete authorization from a browser OAuth provider' })
  @ApiEnvelope(BrowserOAuthResultDto)
  async oauthComplete(
    @Body() dto: BrowserOAuthCompleteDto,
    @Headers('origin') origin: string | undefined,
    @Headers('x-netverse-request') marker: string | undefined,
    @Headers('x-netverse-browser') browserId: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BrowserOAuthResultDto> {
    response.setHeader('Cache-Control', 'no-store');
    this.security.checkOrigin(origin, marker);
    const result = await this.oauth.complete(dto.state, dto.credential, { browserId, cookie });
    if (result.status !== 'signed-in') return { status: result.status };
    setRefreshCookie(response, result.result.refreshToken, this.config.tokens.refreshTtlDays);
    return { status: 'signed-in', session: result.result.token };
  }

  @Post('oauth/confirmation-code')
  @HttpCode(202)
  @Public()
  @AuthThrottle()
  @ApiOperation({ summary: 'Send the code for linking a browser OAuth provider' })
  @ApiEnvelope(AcceptedDto, 202)
  async oauthCode(
    @Body() dto: BrowserOAuthStateDto,
    @Headers('origin') origin: string | undefined,
    @Headers('x-netverse-request') marker: string | undefined,
    @Headers('x-netverse-browser') browserId: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AcceptedDto> {
    response.setHeader('Cache-Control', 'no-store');
    this.security.checkOrigin(origin, marker);
    await this.oauth.sendCode(dto.state, { browserId, cookie });
    return { accepted: true };
  }

  @Post('oauth/confirm')
  @HttpCode(200)
  @Public()
  @AuthThrottle()
  @ApiOperation({
    summary: 'Confirm access to the account being linked to a browser OAuth provider',
  })
  @ApiEnvelope(BrowserOAuthResultDto)
  async oauthConfirm(
    @Body() dto: BrowserOAuthConfirmDto,
    @Headers('origin') origin: string | undefined,
    @Headers('x-netverse-request') marker: string | undefined,
    @Headers('x-netverse-browser') browserId: string | undefined,
    @Headers('cookie') cookie: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BrowserOAuthResultDto> {
    response.setHeader('Cache-Control', 'no-store');
    this.security.checkOrigin(origin, marker);
    if (Boolean(dto.password) === Boolean(dto.code)) throw new BadRequestException();
    const result = await this.oauth.confirm(dto.state, dto, { browserId, cookie });
    if (result.status !== 'signed-in') return { status: result.status };
    setRefreshCookie(response, result.result.refreshToken, this.config.tokens.refreshTtlDays);
    return { status: 'signed-in', session: result.result.token };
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
    response.setHeader('Cache-Control', 'no-store');
    this.security.checkOrigin(origin, marker);
    return this.security.bootstrap(cookie);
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
    response.setHeader('Cache-Control', 'no-store');
    this.security.checkOrigin(origin, marker);
    await this.security.revoke(dto.proof);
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
    response.setHeader('Cache-Control', 'no-store');
    this.security.checkOrigin(origin, marker);
    const result = await this.security.refresh(cookie, csrf);
    setRefreshCookie(response, result.refreshToken, this.config.tokens.refreshTtlDays);
    return result.token;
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
    response.setHeader('Cache-Control', 'no-store');
    this.security.checkOrigin(origin, marker);
    await this.security.logout(cookie, csrf);
    response.clearCookie(BROWSER_REFRESH_COOKIE, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
    });
    return { accepted: true };
  }
}
