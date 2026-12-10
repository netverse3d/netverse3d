import { ProviderAvatarImportJob } from './jobs/provider-avatar-import.job';
import { ProviderAvatarImportService } from './services/provider-avatar-import.service';
import { MediaClient } from './adapters/media-client';
import { Global, Module } from '@nestjs/common';
import { AppConfig } from '../../config/app-config';
import { KeysModule } from '../keys/keys.module';
import { ServiceClientsModule } from '../service-clients/service-clients.module';
import { ServiceClientService } from '../service-clients/services/service-client.service';
import { EventConsumer, OutboxModule } from '@netverse/nest-kit';
import { createMediaEventConsumer } from './adapters/media-event-consumer';
import { ProcessedEventsRepository } from './repositories/processed-events.repository';
import { MediaEventIntakeService } from './services/media-event-intake.service';
import { createOtpSender } from './adapters/otp-senders';
import { AuthController } from './controllers/auth.controller';
import { BrowserAuthController } from './controllers/browser-auth.controller';
import { MeController } from './controllers/me.controller';
import { PlayersController } from './controllers/players.controller';
import { UsernamesController } from './controllers/usernames.controller';
import { SessionStateGuard } from './guards/session-state.guard';
import { IdentityCleanupJob } from './jobs/identity-cleanup.job';
import { IdentityCleanupService } from './services/identity-cleanup.service';
import { OtpSender } from './ports/otp-sender';
import { OtpRepository } from './repositories/otp.repository';
import { PrincipalRepository } from './repositories/principal.repository';
import { SessionRepository } from './repositories/session.repository';
import { UsernameRepository } from './repositories/username.repository';
import { CredentialService } from './services/credential.service';
import { AccountService } from './services/account.service';
import { OtpService } from './services/otp.service';
import { PasswordService } from './services/password.service';
import { PublicProfileService } from './services/public-profile.service';
import { SocialLoginService } from './services/social-login.service';
import { TokenService } from './services/token.service';
import { BrowserOAuthRepository } from './repositories/browser-oauth.repository';
import { BrowserOAuthService } from './services/browser-oauth.service';
import { UsernameService } from './services/username.service';
import { BrowserSecurityService } from './services/browser-security.service';
import { FacebookProvider, GithubProvider, ZaloProvider } from './social/access-token.providers';
import { AppleProvider, GoogleProvider } from './social/oidc-id-token.providers';
import { SocialProviderRegistry } from './social/social-provider.registry';

@Global()
@Module({
  imports: [KeysModule, OutboxModule, ServiceClientsModule],
  controllers: [
    AuthController,
    BrowserAuthController,
    MeController,
    PlayersController,
    UsernamesController,
  ],
  providers: [
    MediaClient,
    PrincipalRepository,
    SessionRepository,
    OtpRepository,
    UsernameRepository,
    UsernameService,
    PublicProfileService,
    AccountService,
    PasswordService,
    OtpService,
    TokenService,
    BrowserSecurityService,
    BrowserOAuthService,
    BrowserOAuthRepository,
    CredentialService,
    SocialLoginService,
    SocialProviderRegistry,
    GoogleProvider,
    AppleProvider,
    FacebookProvider,
    ZaloProvider,
    GithubProvider,
    SessionStateGuard,
    IdentityCleanupService,
    IdentityCleanupJob,
    ProviderAvatarImportService,
    ProviderAvatarImportJob,
    ProcessedEventsRepository,
    MediaEventIntakeService,
    {
      provide: EventConsumer,
      useFactory: createMediaEventConsumer,
      inject: [AppConfig, ProcessedEventsRepository],
    },
    { provide: OtpSender, useFactory: createOtpSender, inject: [AppConfig, ServiceClientService] },
  ],
  exports: [SessionStateGuard, CredentialService, TokenService],
})
export class IdentityModule {}
