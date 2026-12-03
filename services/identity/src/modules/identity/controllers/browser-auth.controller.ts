import { Body, Controller, ForbiddenException, Headers, HttpCode, Post, Res } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, AuthThrottle, Public } from '@netverse/nest-kit';
import type { Response } from 'express';
import { AppConfig } from '../../../config/app-config';
import { BrowserRevocationDto, LoginDto } from '../dto/identity-request.dto';
import { AcceptedDto, BrowserCsrfDto, BrowserTokenDto } from '../dto/identity-response.dto';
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
