export type AccountProfile = {
  id: string;
  email: string | null;
  displayName: string | null;
  emailVerified?: boolean;
  hasPassword?: boolean;
};

export type OAuthProvider = 'GOOGLE' | 'GITHUB';
