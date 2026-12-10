import { Injectable } from '@nestjs/common';
import { AppException } from '@netverse/nest-kit';
import { AuditService } from '@netverse/nest-kit';
import { TokenPairDto } from '../dto/identity-response.dto';
import { IdentityErrorCode } from '../identity-error-codes';
import {
  DbTransaction,
  ExternalIdentityRow,
  PrincipalRepository,
  PrincipalRow,
} from '../repositories/principal.repository';
import {
  SocialCredential,
  SocialProfile,
  SocialProviderName,
  usesBrowserOAuth,
} from '../social/social-provider';
import { SocialProviderRegistry } from '../social/social-provider.registry';
import { CredentialService, normalizeEmail } from './credential.service';
import { TokenService, type BrowserSessionExpectation } from './token.service';

const UNIQUE_VIOLATION = 'P2002';

@Injectable()
export class SocialLoginService {
  constructor(
    private readonly registry: SocialProviderRegistry,
    private readonly principals: PrincipalRepository,
    private readonly credentials: CredentialService,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
  ) {}

  enabledProviders(): SocialProviderName[] {
    return this.registry.enabledProviders();
  }

  async login(
    provider: SocialProviderName,
    input: SocialCredential,
    tenantId: string | null,
  ): Promise<TokenPairDto> {
    const profile = await this.registry.verify(provider, input);
    const principal = await this.resolvePrincipal(provider, profile);
    return this.startSession(principal, provider, tenantId);
  }

  async startSession(
    principal: PrincipalRow,
    provider: SocialProviderName,
    tenantId: string | null,
    browserHash?: string,
    previousBrowserSession?: BrowserSessionExpectation,
  ): Promise<TokenPairDto> {
    const pair = await this.tokens.startSession(principal, tenantId, {
      browserHash,
      previousBrowserSession,
    });
    await this.audit.recordWithoutFailing({
      action: 'auth.social_login',
      resourceType: 'principal',
      resourceId: principal.id,
      outcome: 'SUCCESS',
      actorSubject: principal.id,
      tenantId,
      metadata: { provider },
    });
    return pair;
  }

  async link(
    principalId: string,
    provider: SocialProviderName,
    input: SocialCredential,
  ): Promise<void> {
    const profile = await this.registry.verify(provider, input);
    await this.linkVerified(
      principalId,
      provider,
      profile.subject,
      this.matchEmail(profile),
      profile.avatarUrl,
    );
  }

  async linkVerified(
    principalId: string,
    provider: SocialProviderName,
    providerSubject: string,
    email: string | null,
    avatarUrl: string | null,
    transaction?: DbTransaction,
  ): Promise<void> {
    try {
      await this.principals.createExternal(
        { principalId, provider, providerSubject, email },
        transaction,
      );
      if (avatarUrl) await this.principals.queueProviderAvatar(principalId, avatarUrl, transaction);
    } catch (error) {
      if ((error as { code?: string } | null)?.code === UNIQUE_VIOLATION) {
        throw new AppException(IdentityErrorCode.IDENTITY_ALREADY_LINKED);
      }
      throw error;
    }
  }

  listLinked(principalId: string): Promise<ExternalIdentityRow[]> {
    return this.principals.listExternal(principalId);
  }

  async unlink(principalId: string, provider: SocialProviderName): Promise<void> {
    await this.principals.transaction(async (transaction) => {
      const principal = await this.principals.lockAndFind(principalId, transaction);
      if (!principal || principal.status !== 'ACTIVE') {
        throw new AppException(IdentityErrorCode.SESSION_REVOKED);
      }
      const linked = await this.principals.listExternal(principalId, transaction);
      if (!linked.some((identity) => identity.provider === provider)) {
        throw new AppException(IdentityErrorCode.PROVIDER_DISABLED);
      }
      const enabled = this.enabledProviders();
      const hasAlternative = linked.some(
        (identity) => identity.provider !== provider && enabled.includes(identity.provider),
      );
      if (!(principal.emailVerifiedAt && principal.passwordHash) && !hasAlternative) {
        throw new AppException(IdentityErrorCode.LAST_SIGN_IN_METHOD);
      }
      await this.principals.deleteExternal(principalId, provider, transaction);
    });
  }

  matchEmail(profile: SocialProfile): string | null {
    return profile.email && profile.emailVerified ? normalizeEmail(profile.email) : null;
  }

  async resolvePrincipal(
    provider: SocialProviderName,
    profile: SocialProfile,
  ): Promise<PrincipalRow> {
    const linked = await this.principals.findExternal(provider, profile.subject);
    if (linked) {
      return linked.principal;
    }

    const email = this.matchEmail(profile);
    const sameEmail = email ? await this.principals.findByEmail(email) : null;
    if (sameEmail && (!sameEmail.emailVerifiedAt || usesBrowserOAuth(provider))) {
      throw new AppException(IdentityErrorCode.EMAIL_LINK_REQUIRED);
    }

    const recoveryEmail = profile.recoveryEmailVerified === false ? null : email;
    try {
      return await this.principals.transaction(async (transaction) => {
        const principal =
          sameEmail ??
          (await this.principals.create(
            {
              email: recoveryEmail,
              emailVerifiedAt: recoveryEmail ? new Date() : null,
              displayName: profile.displayName,
              avatarUrl: profile.avatarUrl,
            },
            transaction,
          ));
        await this.principals.createExternal(
          { principalId: principal.id, provider, providerSubject: profile.subject, email },
          transaction,
        );
        if (sameEmail && profile.avatarUrl) {
          await this.principals.queueProviderAvatar(principal.id, profile.avatarUrl, transaction);
        }
        if (!sameEmail) {
          await this.credentials.emitUserEvent('user.registered', principal, transaction);
        }
        return principal;
      });
    } catch (error) {
      if ((error as { code?: string } | null)?.code === UNIQUE_VIOLATION) {
        const raced = await this.principals.findExternal(provider, profile.subject);
        if (raced) {
          return raced.principal;
        }
        if (email && usesBrowserOAuth(provider) && (await this.principals.findByEmail(email))) {
          throw new AppException(IdentityErrorCode.EMAIL_LINK_REQUIRED);
        }
      }
      throw error;
    }
  }
}
