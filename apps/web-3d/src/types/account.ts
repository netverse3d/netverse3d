import type { AvatarRef } from './player.ts';

export type AccountProfile = {
  id: string;
  avatar?: AvatarRef;
  providerAvatarMediaId?: string | null;
  email: string | null;
  displayName: string | null;
  username: string | null;
  usernameChangeableAt: string | null;
  emailVerified?: boolean;
  hasPassword?: boolean;
};

export type OAuthProvider = 'GOOGLE' | 'GITHUB';
