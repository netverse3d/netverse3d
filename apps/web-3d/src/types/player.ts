export type AvatarSource = 'UPLOAD' | 'PRESET' | 'PROVIDER';
export type AvatarRef = { source: AvatarSource; mediaId: string };
export type AvatarChoice =
  | { source: 'PRESET'; presetId: string }
  | { source: 'UPLOAD'; mediaId: string }
  | { source: 'PROVIDER' };
export type AvatarPreset = { id: string; mediaId: string };

export type PublicPlayer = {
  id: string;
  username: string | null;
  displayName: string | null;
  avatar: AvatarRef;
  joinedOn: string;
};

export type ProfileLookup = { profile: PublicPlayer } | { error: 'locked' | 'missing' | 'failed' };

export type AvatarStill = 'full-body' | 'portrait';
