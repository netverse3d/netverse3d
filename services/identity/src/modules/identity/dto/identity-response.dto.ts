import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AVATAR_SOURCES, type AvatarSourceValue } from '../domain/avatar';

export class TokenPairDto {
  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType: string;

  @ApiProperty({ example: 900 })
  expiresIn: number;

  @ApiProperty({ type: String, nullable: true })
  tenantId: string | null;
}

export class BrowserTokenDto {
  @ApiProperty()
  revocationProof: string;

  @ApiProperty({ format: 'uuid' })
  sessionId: string;

  @ApiProperty()
  accessToken: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType: string;

  @ApiProperty({ example: 900 })
  expiresIn: number;

  @ApiProperty({ type: String, nullable: true })
  tenantId: string | null;
}

export class BrowserCsrfDto {
  @ApiProperty()
  rotationPending: boolean;

  @ApiProperty()
  revocationProof: string;

  @ApiProperty({ format: 'uuid' })
  sessionId: string;

  @ApiProperty()
  csrfToken: string;
}

export class AcceptedDto {
  @ApiProperty({ example: true })
  accepted: boolean;
}

export class ProvidersDto {
  @ApiProperty({ type: [String] })
  providers: string[];
}

export class MembershipSummaryDto {
  @ApiProperty({ format: 'uuid' })
  tenantId: string;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: [String] })
  roles: string[];
}

export class AvatarDto {
  @ApiProperty({
    enum: AVATAR_SOURCES,
    description:
      'UPLOAD or PRESET chosen by the player, PROVIDER for the imported Google or GitHub photo, otherwise a PRESET assigned from the account id',
  })
  source: AvatarSourceValue;

  @ApiProperty({ format: 'uuid', description: 'Public media object; ask media for a download URL' })
  mediaId: string;
}

export class AvatarPresetDto {
  @ApiProperty({ example: 'preset-07' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  mediaId: string;
}

export class AvatarPresetListDto {
  @ApiProperty({ type: [AvatarPresetDto] })
  presets: AvatarPresetDto[];
}

export class ProfileDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: String, nullable: true })
  email: string | null;

  @ApiProperty()
  emailVerified: boolean;

  @ApiProperty({ type: String, nullable: true })
  displayName: string | null;

  @ApiProperty({ type: () => AvatarDto })
  avatar: AvatarDto;

  @ApiProperty({ type: String, nullable: true, example: 'baodhg' })
  username: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  usernameChangeableAt: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Imported Google or GitHub photo the player can switch back to',
  })
  providerAvatarMediaId: string | null;

  @ApiProperty()
  hasPassword: boolean;

  @ApiProperty({ type: [MembershipSummaryDto] })
  memberships: MembershipSummaryDto[];
}

export class SessionDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: String, nullable: true })
  tenantId: string | null;

  @ApiProperty({ type: String, nullable: true })
  ip: string | null;

  @ApiProperty({ type: String, nullable: true })
  userAgent: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  @ApiProperty({ format: 'date-time' })
  lastUsedAt: string;

  @ApiProperty()
  current: boolean;
}

export class SessionListDto {
  @ApiProperty({ type: [SessionDto] })
  sessions: SessionDto[];
}

export class LinkedIdentityDto {
  @ApiProperty()
  provider: string;

  @ApiProperty({ type: String, nullable: true })
  email: string | null;

  @ApiProperty({ format: 'date-time' })
  linkedAt: string;
}

export class LinkedIdentityListDto {
  @ApiProperty({ type: [LinkedIdentityDto] })
  identities: LinkedIdentityDto[];
}

export class BrowserOAuthDestinationDto {
  @ApiProperty()
  url: string;
}

export class BrowserOAuthResultDto {
  @ApiProperty({ enum: ['confirmation-required', 'signed-in', 'linked'] })
  status: 'confirmation-required' | 'signed-in' | 'linked';

  @ApiPropertyOptional({ type: BrowserTokenDto })
  session?: BrowserTokenDto;
}

export class PublicPlayerDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: String, nullable: true, example: 'baodhg' })
  username: string | null;

  @ApiProperty({ type: String, nullable: true })
  displayName: string | null;

  @ApiProperty({ type: () => AvatarDto })
  avatar: AvatarDto;

  @ApiProperty({ format: 'date', example: '2026-11-03' })
  joinedOn: string;
}

export const USERNAME_UNAVAILABLE_REASONS = ['invalid', 'reserved', 'taken', 'held'] as const;
export type UsernameUnavailableReason = (typeof USERNAME_UNAVAILABLE_REASONS)[number];

export class UsernameAvailabilityDto {
  @ApiProperty({ example: 'baodhg' })
  username: string;

  @ApiProperty()
  available: boolean;

  @ApiProperty({ enum: USERNAME_UNAVAILABLE_REASONS, nullable: true })
  reason: UsernameUnavailableReason | null;
}
