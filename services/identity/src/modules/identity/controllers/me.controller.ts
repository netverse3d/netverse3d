import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Actor } from '@netverse/nest-kit';
import { AVATAR_PRESET_IDS, avatarPresetMediaId } from '@netverse/nest-kit';
import { CurrentActor } from '@netverse/nest-kit';
import { ApiEnvelope } from '@netverse/nest-kit';
import { Audit } from '@netverse/nest-kit';
import {
  ChangePasswordDto,
  EmailDto,
  SetupPasswordDto,
  VerifyEmailDto,
  LinkIdentityDto,
  ProviderParamDto,
  SetAvatarDto,
  SetUsernameDto,
  UpdateProfileDto,
} from '../dto/identity-request.dto';
import {
  AvatarPresetListDto,
  AcceptedDto,
  LinkedIdentityListDto,
  ProfileDto,
  SessionListDto,
} from '../dto/identity-response.dto';
import { AccountService } from '../services/account.service';
import { CredentialService } from '../services/credential.service';
import { SocialLoginService } from '../services/social-login.service';

@ApiTags('me')
@Controller('me')
export class MeController {
  constructor(
    private readonly account: AccountService,
    private readonly credentials: CredentialService,
    private readonly social: SocialLoginService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Current account and tenant memberships' })
  @ApiEnvelope(ProfileDto)
  profile(@CurrentActor() actor: Actor): Promise<ProfileDto> {
    return this.account.profile(actor.subject);
  }

  @Patch()
  @Audit({ action: 'principal.update_profile', resourceType: 'principal' })
  @ApiOperation({ summary: 'Update display name' })
  @ApiEnvelope(ProfileDto)
  update(@Body() dto: UpdateProfileDto, @CurrentActor() actor: Actor): Promise<ProfileDto> {
    return this.account.updateProfile(actor.subject, dto);
  }

  @Get('avatar/presets')
  @ApiOperation({ summary: 'Preset avatars a player can choose, with their media ids' })
  @ApiEnvelope(AvatarPresetListDto)
  avatarPresets(): AvatarPresetListDto {
    return {
      presets: AVATAR_PRESET_IDS.map((id) => ({ id, mediaId: avatarPresetMediaId(id) })),
    };
  }

  @Put('avatar')
  @Audit({ action: 'principal.set_avatar', resourceType: 'principal' })
  @ApiOperation({
    summary: 'Choose a preset, an avatar this account uploaded, or the imported provider photo',
  })
  @ApiEnvelope(ProfileDto)
  setAvatar(@Body() dto: SetAvatarDto, @CurrentActor() actor: Actor): Promise<ProfileDto> {
    return this.account.setAvatar(actor.subject, dto);
  }

  @Put('username')
  @Audit({ action: 'principal.set_username', resourceType: 'principal' })
  @ApiOperation({ summary: 'Choose or change the account username' })
  @ApiEnvelope(ProfileDto)
  setUsername(@Body() dto: SetUsernameDto, @CurrentActor() actor: Actor): Promise<ProfileDto> {
    return this.account.setUsername(actor.subject, dto.username);
  }

  @Post('password')
  @HttpCode(HttpStatus.OK)
  @Audit({ action: 'principal.change_password', resourceType: 'principal' })
  @ApiOperation({ summary: 'Change password and end every session' })
  @ApiEnvelope(AcceptedDto)
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentActor() actor: Actor,
  ): Promise<AcceptedDto> {
    await this.credentials.changePassword(actor.subject, dto.currentPassword, dto.newPassword);
    return { accepted: true };
  }

  @Post('email')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Request an email change verification code' })
  @ApiEnvelope(AcceptedDto, HttpStatus.ACCEPTED)
  async beginEmailChange(
    @Body() dto: EmailDto,
    @CurrentActor() actor: Actor,
  ): Promise<AcceptedDto> {
    await this.credentials.requireRecentSignIn(actor.subject, actor.sessionId);
    await this.credentials.beginEmailChange(actor.subject, dto.email);
    return { accepted: true };
  }

  @Post('email/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Set the account email after verifying the new address' })
  @ApiEnvelope(AcceptedDto)
  async verifyEmailChange(
    @Body() dto: VerifyEmailDto,
    @CurrentActor() actor: Actor,
  ): Promise<AcceptedDto> {
    await this.credentials.requireRecentSignIn(actor.subject, actor.sessionId);
    await this.credentials.confirmEmailChange(actor.subject, dto.email, dto.code);
    return { accepted: true };
  }

  @Post('password/setup-code')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Send a code to authorize setting the first password' })
  @ApiEnvelope(AcceptedDto, HttpStatus.ACCEPTED)
  async requestPasswordSetup(@CurrentActor() actor: Actor): Promise<AcceptedDto> {
    await this.credentials.requireRecentSignIn(actor.subject, actor.sessionId);
    await this.credentials.requestPasswordSetup(actor.subject);
    return { accepted: true };
  }

  @Post('password/setup')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Set the first password with email confirmation and end every session' })
  @ApiEnvelope(AcceptedDto)
  async setupPassword(
    @Body() dto: SetupPasswordDto,
    @CurrentActor() actor: Actor,
  ): Promise<AcceptedDto> {
    await this.credentials.requireRecentSignIn(actor.subject, actor.sessionId);
    await this.credentials.setupPassword(actor.subject, dto.code, dto.newPassword);
    return { accepted: true };
  }

  @Get('sessions')
  @ApiOperation({ summary: 'List active sessions' })
  @ApiEnvelope(SessionListDto)
  listSessions(@CurrentActor() actor: Actor): Promise<SessionListDto> {
    return this.account.listSessions(actor);
  }

  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit({ action: 'session.revoke', resourceType: 'session' })
  @ApiOperation({ summary: 'End one session' })
  @ApiNoContentResponse()
  revokeSession(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentActor() actor: Actor,
  ): Promise<void> {
    return this.account.revokeSession(actor.subject, id);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @Audit({ action: 'session.revoke_all', resourceType: 'principal' })
  @ApiOperation({ summary: 'End every session and invalidate issued tokens' })
  @ApiEnvelope(AcceptedDto)
  async logoutAll(@CurrentActor() actor: Actor): Promise<AcceptedDto> {
    await this.credentials.logoutEverywhere(actor.subject);
    return { accepted: true };
  }

  @Get('identities')
  @ApiOperation({ summary: 'List linked sign-in providers' })
  @ApiEnvelope(LinkedIdentityListDto)
  async listIdentities(@CurrentActor() actor: Actor): Promise<LinkedIdentityListDto> {
    const rows = await this.social.listLinked(actor.subject);
    return {
      identities: rows.map((row) => ({
        provider: row.provider,
        email: row.email,
        linkedAt: row.createdAt.toISOString(),
      })),
    };
  }

  @Post('identities/:provider')
  @HttpCode(HttpStatus.OK)
  @Audit({ action: 'identity.link', resourceType: 'principal' })
  @ApiOperation({ summary: 'Link a sign-in provider to this account' })
  @ApiEnvelope(AcceptedDto)
  async link(
    @Param() { provider }: ProviderParamDto,
    @Body() dto: LinkIdentityDto,
    @CurrentActor() actor: Actor,
  ): Promise<AcceptedDto> {
    await this.social.link(actor.subject, provider, {
      credential: dto.credential,
      redirectUri: dto.redirectUri,
    });
    return { accepted: true };
  }

  @Delete('identities/:provider')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit({ action: 'identity.unlink', resourceType: 'principal' })
  @ApiOperation({ summary: 'Unlink a sign-in provider' })
  @ApiNoContentResponse()
  unlink(@Param() { provider }: ProviderParamDto, @CurrentActor() actor: Actor): Promise<void> {
    return this.social.unlink(actor.subject, provider);
  }
}
