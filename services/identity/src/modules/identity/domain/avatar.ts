import { assignedAvatarPreset, avatarPresetMediaId } from '@netverse/nest-kit';

export const AVATAR_SOURCES = ['UPLOAD', 'PRESET', 'PROVIDER'] as const;
export type AvatarSourceValue = (typeof AVATAR_SOURCES)[number];

export const AVATAR_OWNER_TYPE = 'account';

export interface AvatarState {
  id: string;
  avatarSource: AvatarSourceValue | null;
  avatarMediaId: string | null;
  providerAvatarMediaId: string | null;
}

export interface Avatar {
  source: AvatarSourceValue;
  mediaId: string;
}

export interface MediaSummary {
  id: string;
  status: string;
  purpose: string | null;
  mediaClass: string;
  ownerType: string | null;
  ownerId: string | null;
}

export function resolveAvatar(state: AvatarState): Avatar {
  const chosen =
    state.avatarSource === 'PROVIDER' ? state.providerAvatarMediaId : state.avatarMediaId;
  if (state.avatarSource && chosen) {
    return { source: state.avatarSource, mediaId: chosen };
  }
  if (state.providerAvatarMediaId) {
    return { source: 'PROVIDER', mediaId: state.providerAvatarMediaId };
  }
  return { source: 'PRESET', mediaId: avatarPresetMediaId(assignedAvatarPreset(state.id)) };
}

export function isOwnUploadedAvatar(media: MediaSummary, principalId: string): boolean {
  return (
    media.status === 'ACTIVE' &&
    media.purpose === 'AVATAR' &&
    media.mediaClass === 'USER_CONTENT' &&
    media.ownerType === AVATAR_OWNER_TYPE &&
    media.ownerId === principalId
  );
}
