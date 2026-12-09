export type PublicPlayer = {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

export type ProfileLookup = { profile: PublicPlayer } | { error: 'locked' | 'missing' | 'failed' };
