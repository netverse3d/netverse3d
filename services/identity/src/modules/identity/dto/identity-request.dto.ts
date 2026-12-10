import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Length,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { AVATAR_PRESET_IDS } from '@netverse/nest-kit';
import { AVATAR_SOURCES, type AvatarSourceValue } from '../domain/avatar';
import {
  BROWSER_OAUTH_PROVIDERS,
  type BrowserOAuthProvider,
  SOCIAL_PROVIDERS,
  SocialProviderName,
} from '../social/social-provider';

const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72;

export class BrowserRevocationDto {
  @ApiProperty()
  @IsString()
  @Length(1, 256)
  proof: string;
}

export class BrowserOAuthProviderDto {
  @IsIn(BROWSER_OAUTH_PROVIDERS)
  provider: BrowserOAuthProvider;
}

export class BrowserOAuthStateDto {
  @ApiProperty()
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  state: string;
}

export class BrowserOAuthCompleteDto extends BrowserOAuthStateDto {
  @ApiProperty()
  @IsString()
  @Length(1, 8192)
  credential: string;
}

export class BrowserOAuthConfirmDto extends BrowserOAuthStateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, PASSWORD_MAX)
  password?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\d{6}$/)
  code?: string;
}

export class RegisterDto {
  @ApiProperty({ format: 'email' })
  @IsEmail()
  @MaxLength(320)
  email: string;

  @ApiProperty({ minLength: PASSWORD_MIN, maxLength: PASSWORD_MAX })
  @IsString()
  @Length(PASSWORD_MIN, PASSWORD_MAX)
  password: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;
}

export class EmailDto {
  @ApiProperty({ format: 'email' })
  @IsEmail()
  @MaxLength(320)
  email: string;
}

export class VerifyEmailDto extends EmailDto {
  @ApiProperty({ example: '123456' })
  @Matches(/^\d{6}$/)
  code: string;
}

export class LoginDto extends EmailDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX)
  password: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}

export class SocialLoginDto {
  @ApiProperty({
    description: 'ID token, access token or authorization code, depending on the provider',
  })
  @IsString()
  @Length(1, 8192)
  credential: string;

  @ApiPropertyOptional({ description: 'Required when the provider exchanged a code' })
  @IsOptional()
  @IsUrl({ require_tld: false })
  redirectUri?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}

export class LinkIdentityDto {
  @ApiProperty()
  @IsString()
  @Length(1, 8192)
  credential: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_tld: false })
  redirectUri?: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString()
  @Length(20, 256)
  refreshToken: string;
}

export class ResetPasswordDto extends VerifyEmailDto {
  @ApiProperty({ minLength: PASSWORD_MIN, maxLength: PASSWORD_MAX })
  @IsString()
  @Length(PASSWORD_MIN, PASSWORD_MAX)
  newPassword: string;
}

export class SetupPasswordDto {
  @ApiProperty()
  @IsString()
  @Matches(/^\d{6}$/)
  code: string;

  @ApiProperty({ minLength: PASSWORD_MIN, maxLength: PASSWORD_MAX })
  @IsString()
  @Length(PASSWORD_MIN, PASSWORD_MAX)
  newPassword: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX)
  currentPassword: string;

  @ApiProperty({ minLength: PASSWORD_MIN, maxLength: PASSWORD_MAX })
  @IsString()
  @Length(PASSWORD_MIN, PASSWORD_MAX)
  newPassword: string;
}

export class SwitchTenantDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  tenantId: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ maxLength: 120, pattern: '\\S' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Matches(/\S/)
  displayName?: string;
}

export class SetAvatarDto {
  @ApiProperty({ enum: AVATAR_SOURCES })
  @IsIn(AVATAR_SOURCES)
  source: AvatarSourceValue;

  @ApiPropertyOptional({ enum: AVATAR_PRESET_IDS, description: 'Required when source is PRESET' })
  @ValidateIf((dto: SetAvatarDto) => dto.source === 'PRESET')
  @IsIn(AVATAR_PRESET_IDS)
  presetId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Required when source is UPLOAD: an avatar this account uploaded to media',
  })
  @ValidateIf((dto: SetAvatarDto) => dto.source === 'UPLOAD')
  @IsUUID()
  mediaId?: string;
}

export class ProviderParamDto {
  @ApiProperty({ enum: SOCIAL_PROVIDERS })
  @IsIn(SOCIAL_PROVIDERS)
  provider: SocialProviderName;
}

export class SetUsernameDto {
  @ApiProperty({ minLength: 3, maxLength: 20, example: 'baodhg' })
  @IsString()
  @MaxLength(64)
  username: string;
}

export class PlayerParamDto {
  @ApiProperty({ description: 'Account id or username' })
  @IsString()
  @MaxLength(64)
  player: string;
}

export class UsernameParamDto {
  @ApiProperty({ minLength: 3, maxLength: 20 })
  @IsString()
  @MaxLength(64)
  username: string;
}
