import { ForbiddenException, Injectable } from '@nestjs/common';
import { AppException } from '@netverse/nest-kit';
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { AppConfig } from '../../../config/app-config';
import {
  BrowserOAuthRepository,
  type BrowserOAuthAttemptRow,
} from '../repositories/browser-oauth.repository';
import { IdentityErrorCode } from '../identity-error-codes';
import { OtpSender } from '../ports/otp-sender';
import { PrincipalRepository, type PrincipalRow } from '../repositories/principal.repository';
import { SessionRepository } from '../repositories/session.repository';
import { SocialProviderRegistry } from '../social/social-provider.registry';
import type { BrowserOAuthProvider, SocialProfile } from '../social/social-provider';
import { BrowserSecurityService, type BrowserSessionResult } from './browser-security.service';
import { CredentialService } from './credential.service';
import { SocialLoginService } from './social-login.service';
import type { BrowserSessionExpectation } from './token.service';

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const randomKey = () => randomBytes(32).toString('base64url');

type BrowserContext = { browserId?: string; cookie?: string };
type OAuthResult =
  | { status: 'confirmation-required' | 'linked' }
  | { status: 'signed-in'; result: BrowserSessionResult };

@Injectable()
export class BrowserOAuthService {
  constructor(
    private readonly config: AppConfig,
    private readonly attempts: BrowserOAuthRepository,
    private readonly principals: PrincipalRepository,
    private readonly sessions: SessionRepository,
    private readonly registry: SocialProviderRegistry,
    private readonly social: SocialLoginService,
    private readonly browser: BrowserSecurityService,
    private readonly credentials: CredentialService,
    private readonly otpSender: OtpSender,
  ) {}

  providers(): BrowserOAuthProvider[] {
    const { google, github } = this.config.social;
    const providers: BrowserOAuthProvider[] = [];
    if (google.clientIds[0] && google.clientSecret) providers.push('GOOGLE');
    if (github.clientId && github.clientSecret) providers.push('GITHUB');
    return providers;
  }

  async begin(
    provider: BrowserOAuthProvider,
    context: BrowserContext,
    link?: { csrf?: string; sessionId?: string },
  ): Promise<string> {
    if (!this.providers().includes(provider)) {
      throw new AppException(IdentityErrorCode.PROVIDER_DISABLED);
    }
    const browserHash = this.browser.browserHash(context.browserId);
    const sessionId = await this.sessionId(context.cookie);
    if (link) {
      if (!sessionId) throw new ForbiddenException();
      await this.browser.authorize(context.cookie, link.csrf);
      if (sessionId !== link.sessionId) throw new AppException(IdentityErrorCode.SESSION_REVOKED);
    }
    const state = randomKey();
    const verifier = randomKey();
    const nonce = randomKey();
    await this.attempts.create({
      stateHash: hash(state),
      browserHash,
      provider,
      sessionId,
      previousSessionId: await this.sessions.currentBrowserBinding(browserHash),
      link: Boolean(link),
      verifier,
      nonce,
      expiresAt: new Date(Date.now() + this.config.otp.ttlMinutes * 60_000),
    });
    const google = provider === 'GOOGLE';
    const url = new URL(
      google
        ? 'https://accounts.google.com/o/oauth2/v2/auth'
        : 'https://github.com/login/oauth/authorize',
    );
    const clientId = google
      ? this.config.social.google.clientIds[0]
      : this.config.social.github.clientId;
    url.search = new URLSearchParams({
      client_id: clientId as string,
      redirect_uri: this.callback(),
      response_type: 'code',
      scope: google ? 'openid email profile' : 'user:email',
      state,
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      ...(google ? { nonce, prompt: 'select_account' } : {}),
    }).toString();
    return url.toString();
  }

  async complete(state: string, code: string, context: BrowserContext): Promise<OAuthResult> {
    const attempt = await this.validAttempt(state, context);
    const now = new Date();
    if (!(await this.attempts.claimExchange(attempt.stateHash, now))) this.invalidAttempt();

    const profile = await this.registry.verify(attempt.provider, {
      credential: code,
      redirectUri: this.callback(),
      browserExchange: { verifier: attempt.verifier, nonce: attempt.nonce },
    });

    if (attempt.link) {
      await this.linkFromSession(attempt, profile);
      return { status: 'linked' };
    }

    try {
      const principal = await this.social.resolvePrincipal(attempt.provider, profile);
      return this.signIn(principal, attempt, context.cookie);
    } catch (error) {
      if (
        !(error instanceof AppException) ||
        error.definition !== IdentityErrorCode.EMAIL_LINK_REQUIRED
      )
        throw error;
      const email = this.social.matchEmail(profile);
      const owner = email && (await this.principals.findByEmail(email));
      if (!owner || !owner.emailVerifiedAt || owner.status !== 'ACTIVE') throw error;
      await this.attempts.patch(attempt.stateHash, {
        principalId: owner.id,
        principalVersion: owner.tokenVersion,
        email,
        providerSubject: profile.subject,
        avatarUrl: profile.avatarUrl,
      });
      return { status: 'confirmation-required' };
    }
  }

  async sendCode(state: string, context: BrowserContext): Promise<void> {
    const { attempt, owner } = await this.confirmation(state, context);
    const now = new Date();
    const cutoff = new Date(now.getTime() - this.config.otp.resendCooldownSeconds * 1000);
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    const issued = await this.principals.transaction(async (transaction) => {
      const current = await this.principals.lockAndFind(owner.id, transaction);
      this.assertOwner(attempt, current);
      return this.attempts.issueCode(
        transaction,
        attempt,
        now,
        cutoff,
        this.config.otp.maxAttempts,
        this.hashCode(attempt.stateHash, code),
      );
    });
    if (!issued || !owner.email) return;
    await this.otpSender.send({
      email: owner.email,
      purpose: 'SOCIAL_LINK',
      code,
      expiresAt: attempt.expiresAt,
      expiresInMinutes: Math.ceil((attempt.expiresAt.getTime() - now.getTime()) / 60_000),
    });
  }

  async confirm(
    state: string,
    proof: { password?: string; code?: string },
    context: BrowserContext,
  ): Promise<OAuthResult> {
    const { attempt, owner } = await this.confirmation(state, context);
    if (proof.password) await this.credentials.verifyLinkPassword(owner, proof.password);
    await this.verifyCode(attempt, proof.code);

    return this.signIn(owner, attempt, context.cookie, async (current, transaction) => {
      this.assertOwner(attempt, current);
      const row = await this.attempts.read(attempt.stateHash, transaction);
      if (!row || row.consumedAt || row.expiresAt <= new Date()) this.invalidAttempt();
      if (proof.password) {
        if (
          current.passwordHash !== owner.passwordHash ||
          (current.lockedUntil && current.lockedUntil > new Date())
        ) {
          throw new AppException(IdentityErrorCode.INVALID_CREDENTIALS);
        }
      } else if (!proof.code || !this.matchesCode(row, proof.code)) {
        throw new AppException(IdentityErrorCode.INVALID_OTP);
      }
      if (!attempt.providerSubject) this.invalidAttempt();
      await this.social.linkVerified(
        current.id,
        attempt.provider,
        attempt.providerSubject,
        attempt.email,
        attempt.avatarUrl,
        transaction,
      );
      await this.attempts.patch(
        attempt.stateHash,
        { consumedAt: new Date(), otpHash: null },
        transaction,
      );
    });
  }

  private async verifyCode(
    attempt: BrowserOAuthAttemptRow,
    code: string | undefined,
  ): Promise<void> {
    if (code === undefined) return;
    if (this.matchesCode(attempt, code)) return;
    await this.attempts.rejectCode(attempt.stateHash, this.config.otp.maxAttempts);
    throw new AppException(IdentityErrorCode.INVALID_OTP);
  }

  private async linkFromSession(attempt: BrowserOAuthAttemptRow, profile: SocialProfile) {
    if (!attempt.sessionId) this.invalidAttempt();
    const source = await this.sessions.findActiveWithPrincipal(attempt.sessionId);
    if (!source || source.principal.status !== 'ACTIVE') this.invalidAttempt();
    await this.principals.transaction(async (transaction) => {
      const current = await this.principals.lockAndFind(source.principalId, transaction);
      if (
        !current ||
        current.status !== 'ACTIVE' ||
        current.tokenVersion !== source.principal.tokenVersion
      )
        this.invalidAttempt();
      if (!(await this.sessions.touchPrincipalSession(source.id, source.principalId, transaction)))
        this.invalidAttempt();
      await this.social.linkVerified(
        source.principalId,
        attempt.provider,
        profile.subject,
        this.social.matchEmail(profile),
        profile.avatarUrl,
        transaction,
      );
    });
  }

  private async confirmation(state: string, context: BrowserContext) {
    const attempt = await this.validAttempt(state, context);
    if (!attempt.principalId || !attempt.providerSubject || !attempt.exchangedAt)
      this.invalidAttempt();
    const owner = await this.principals.findById(attempt.principalId);
    this.assertOwner(attempt, owner);
    return { attempt, owner };
  }

  private assertOwner(
    attempt: BrowserOAuthAttemptRow,
    owner: PrincipalRow | null,
  ): asserts owner is PrincipalRow {
    if (
      !owner ||
      owner.status !== 'ACTIVE' ||
      owner.tokenVersion !== attempt.principalVersion ||
      owner.email !== attempt.email ||
      !owner.emailVerifiedAt
    )
      this.invalidAttempt();
  }

  private async signIn(
    principal: PrincipalRow,
    attempt: BrowserOAuthAttemptRow,
    cookie: string | undefined,
    beforeIssue?: BrowserSessionExpectation['beforeIssue'],
  ): Promise<OAuthResult> {
    if (attempt.sessionId !== (await this.sessionId(cookie))) this.invalidAttempt();
    const pair = await this.social.startSession(
      principal,
      attempt.provider,
      null,
      attempt.browserHash,
      {
        previousSessionId: attempt.previousSessionId,
        isActive: attempt.sessionId !== null,
        beforeIssue,
      },
    );
    return { status: 'signed-in', result: await this.browser.finishLogin(pair, cookie) };
  }

  private async validAttempt(
    state: string,
    context: BrowserContext,
  ): Promise<BrowserOAuthAttemptRow> {
    const browserHash = this.browser.browserHash(context.browserId);
    const attempt = await this.attempts.read(hash(state));
    if (
      !attempt ||
      attempt.browserHash !== browserHash ||
      attempt.expiresAt <= new Date() ||
      attempt.consumedAt ||
      attempt.previousSessionId !== (await this.sessions.currentBrowserBinding(browserHash)) ||
      attempt.sessionId !== (await this.sessionId(context.cookie))
    )
      this.invalidAttempt();
    return attempt;
  }

  private async sessionId(cookie?: string): Promise<string | null> {
    try {
      return (await this.browser.bootstrap(cookie)).sessionId;
    } catch (error) {
      if (error instanceof AppException && error.definition === IdentityErrorCode.REFRESH_INVALID)
        return null;
      throw error;
    }
  }

  private callback(): string {
    return new URL('/', this.config.browser.origin).href;
  }

  private hashCode(stateHash: string, code: string): string {
    return createHmac('sha256', this.config.otp.hashSecret)
      .update(`browser-oauth:${stateHash}:${code}`)
      .digest('hex');
  }

  private matchesCode(attempt: BrowserOAuthAttemptRow, code: string): boolean {
    return Boolean(
      attempt.otpHash &&
      attempt.otpAttempts < this.config.otp.maxAttempts &&
      timingSafeEqual(
        Buffer.from(attempt.otpHash),
        Buffer.from(this.hashCode(attempt.stateHash, code)),
      ),
    );
  }

  private invalidAttempt(): never {
    throw new AppException(IdentityErrorCode.SOCIAL_CREDENTIAL_INVALID);
  }
}
