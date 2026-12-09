export type PublicPlayer = {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  joinedOn: string;
};

export type ProfileLookup = { profile: PublicPlayer } | { error: 'locked' | 'missing' | 'failed' };

export type AvatarStill = 'full-body' | 'portrait';
