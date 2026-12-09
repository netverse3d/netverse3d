export type PublicPlayer = {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  joinedOn: string;
};

export type ProfileLookup = { profile: PublicPlayer } | { error: 'locked' | 'missing' | 'failed' };

export const PORTRAIT_VIEWS = ['three-quarter', 'front', 'side', 'back'] as const;

export type PortraitView = (typeof PORTRAIT_VIEWS)[number];
