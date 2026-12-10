import { HttpStatus } from '@nestjs/common';
import { ErrorCodeDefinition } from '@netverse/nest-kit';

export const IdentityErrorCode = {
  INVALID_CREDENTIALS: {
    code: 'IDENTITY.INVALID_CREDENTIALS',
    httpStatus: HttpStatus.UNAUTHORIZED,
    message: 'Email or password is incorrect',
  },
  EMAIL_NOT_VERIFIED: {
    code: 'IDENTITY.EMAIL_NOT_VERIFIED',
    httpStatus: HttpStatus.FORBIDDEN,
    message: 'Email address has not been verified',
  },
  ACCOUNT_SUSPENDED: {
    code: 'IDENTITY.ACCOUNT_SUSPENDED',
    httpStatus: HttpStatus.FORBIDDEN,
    message: 'Account is suspended',
  },
  INVALID_OTP: {
    code: 'IDENTITY.INVALID_OTP',
    httpStatus: HttpStatus.BAD_REQUEST,
    message: 'Code is invalid or has expired',
  },
  REFRESH_INVALID: {
    code: 'IDENTITY.REFRESH_INVALID',
    httpStatus: HttpStatus.UNAUTHORIZED,
    message: 'Refresh token is invalid or has expired',
  },
  REFRESH_REUSED: {
    code: 'IDENTITY.REFRESH_REUSED',
    httpStatus: HttpStatus.UNAUTHORIZED,
    message: 'Refresh token was already used; the session has been revoked',
  },
  SESSION_REVOKED: {
    code: 'IDENTITY.SESSION_REVOKED',
    httpStatus: HttpStatus.UNAUTHORIZED,
    message: 'Session is no longer valid',
  },
  NOT_A_MEMBER: {
    code: 'IDENTITY.NOT_A_MEMBER',
    httpStatus: HttpStatus.FORBIDDEN,
    message: 'You are not an active member of this tenant',
  },
  PROVIDER_DISABLED: {
    code: 'IDENTITY.PROVIDER_DISABLED',
    httpStatus: HttpStatus.NOT_FOUND,
    message: 'This sign-in provider is not enabled',
  },
  SOCIAL_CREDENTIAL_INVALID: {
    code: 'IDENTITY.SOCIAL_CREDENTIAL_INVALID',
    httpStatus: HttpStatus.UNAUTHORIZED,
    message: 'Provider credential could not be verified',
  },
  PROVIDER_UNAVAILABLE: {
    code: 'IDENTITY.PROVIDER_UNAVAILABLE',
    httpStatus: HttpStatus.SERVICE_UNAVAILABLE,
    message: 'Sign-in provider is temporarily unavailable',
  },
  EMAIL_LINK_REQUIRED: {
    code: 'IDENTITY.EMAIL_LINK_REQUIRED',
    httpStatus: HttpStatus.CONFLICT,
    message: 'Confirm access to the Netverse account before linking this sign-in provider',
  },
  IDENTITY_ALREADY_LINKED: {
    code: 'IDENTITY.IDENTITY_ALREADY_LINKED',
    httpStatus: HttpStatus.CONFLICT,
    message: 'This provider account is already linked',
  },
  LAST_SIGN_IN_METHOD: {
    code: 'IDENTITY.LAST_SIGN_IN_METHOD',
    httpStatus: HttpStatus.CONFLICT,
    message: 'Add another sign-in method before removing this one',
  },
  RECENT_SIGN_IN_REQUIRED: {
    code: 'IDENTITY.RECENT_SIGN_IN_REQUIRED',
    httpStatus: HttpStatus.FORBIDDEN,
    message: 'Sign in again before changing account credentials',
  },
  EMAIL_ALREADY_VERIFIED: {
    code: 'IDENTITY.EMAIL_ALREADY_VERIFIED',
    httpStatus: HttpStatus.CONFLICT,
    message: 'This email address is already verified for the account',
  },
  EMAIL_IN_USE: {
    code: 'IDENTITY.EMAIL_IN_USE',
    httpStatus: HttpStatus.CONFLICT,
    message: 'This email address cannot be added to the account',
  },
  PASSWORD_ALREADY_SET: {
    code: 'IDENTITY.PASSWORD_ALREADY_SET',
    httpStatus: HttpStatus.CONFLICT,
    message: 'This account already has a password',
  },
  PASSWORD_NOT_SET: {
    code: 'IDENTITY.PASSWORD_NOT_SET',
    httpStatus: HttpStatus.CONFLICT,
    message: 'This account has no password',
  },
  TENANT_NOT_FOUND: {
    code: 'IDENTITY.TENANT_NOT_FOUND',
    httpStatus: HttpStatus.NOT_FOUND,
    message: 'Tenant not found',
  },
  TENANT_SLUG_TAKEN: {
    code: 'IDENTITY.TENANT_SLUG_TAKEN',
    httpStatus: HttpStatus.CONFLICT,
    message: 'Tenant slug is already in use',
  },
  ROLE_NOT_FOUND: {
    code: 'IDENTITY.ROLE_NOT_FOUND',
    httpStatus: HttpStatus.BAD_REQUEST,
    message: 'Role not found',
  },
  SERVICE_CLIENT_INVALID: {
    code: 'IDENTITY.SERVICE_CLIENT_INVALID',
    httpStatus: HttpStatus.UNAUTHORIZED,
    message: 'Service account id or secret is incorrect',
  },
  SERVICE_CLIENT_NOT_FOUND: {
    code: 'IDENTITY.SERVICE_CLIENT_NOT_FOUND',
    httpStatus: HttpStatus.NOT_FOUND,
    message: 'Service account not found',
  },
  SERVICE_CLIENT_NAME_TAKEN: {
    code: 'IDENTITY.SERVICE_CLIENT_NAME_TAKEN',
    httpStatus: HttpStatus.CONFLICT,
    message: 'Service account name is already in use',
  },
  AUDIENCE_UNKNOWN: {
    code: 'IDENTITY.AUDIENCE_UNKNOWN',
    httpStatus: HttpStatus.BAD_REQUEST,
    message: 'This service does not issue tokens for one of the audiences',
  },
  AUDIENCE_NOT_ALLOWED: {
    code: 'IDENTITY.AUDIENCE_NOT_ALLOWED',
    httpStatus: HttpStatus.FORBIDDEN,
    message: 'The service account may not request this audience',
  },
  ROLE_NAME_RESERVED: {
    code: 'IDENTITY.ROLE_NAME_RESERVED',
    httpStatus: HttpStatus.BAD_REQUEST,
    message: 'Role name is reserved for the platform',
  },
  MEMBER_NOT_FOUND: {
    code: 'IDENTITY.MEMBER_NOT_FOUND',
    httpStatus: HttpStatus.NOT_FOUND,
    message: 'Member not found',
  },
  PRINCIPAL_NOT_FOUND: {
    code: 'IDENTITY.PRINCIPAL_NOT_FOUND',
    httpStatus: HttpStatus.NOT_FOUND,
    message: 'Account not found',
  },
  PLAYER_NOT_FOUND: {
    code: 'IDENTITY.PLAYER_NOT_FOUND',
    httpStatus: HttpStatus.NOT_FOUND,
    message: 'Player not found',
  },
  PLAYER_LOCKED: {
    code: 'IDENTITY.PLAYER_LOCKED',
    httpStatus: HttpStatus.FORBIDDEN,
    message: 'Player account is locked',
  },
  USERNAME_INVALID: {
    code: 'IDENTITY.USERNAME_INVALID',
    httpStatus: HttpStatus.BAD_REQUEST,
    message:
      'Username must be 3-20 characters of a-z, 0-9, dot or underscore and start with a letter',
  },
  USERNAME_RESERVED: {
    code: 'IDENTITY.USERNAME_RESERVED',
    httpStatus: HttpStatus.BAD_REQUEST,
    message: 'Username is reserved',
  },
  USERNAME_TAKEN: {
    code: 'IDENTITY.USERNAME_TAKEN',
    httpStatus: HttpStatus.CONFLICT,
    message: 'Username is already in use',
  },
  USERNAME_HELD: {
    code: 'IDENTITY.USERNAME_HELD',
    httpStatus: HttpStatus.CONFLICT,
    message: 'Username was recently released and is not available yet',
  },
  USERNAME_CHANGE_TOO_SOON: {
    code: 'IDENTITY.USERNAME_CHANGE_TOO_SOON',
    httpStatus: HttpStatus.CONFLICT,
    message: 'Username was changed recently; try again later',
  },
  AVATAR_MEDIA_REJECTED: {
    code: 'IDENTITY.AVATAR_MEDIA_REJECTED',
    httpStatus: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Only a finished avatar uploaded by this account can be used',
  },
  PROVIDER_AVATAR_MISSING: {
    code: 'IDENTITY.PROVIDER_AVATAR_MISSING',
    httpStatus: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'No Google or GitHub photo has been imported for this account',
  },
  MEDIA_UNAVAILABLE: {
    code: 'IDENTITY.MEDIA_UNAVAILABLE',
    httpStatus: HttpStatus.SERVICE_UNAVAILABLE,
    message: 'Media service is not reachable',
  },
} as const satisfies Record<string, ErrorCodeDefinition>;
