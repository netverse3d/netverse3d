import type { AvatarRef } from '../types/player.ts';

export const AVATAR_UPLOAD_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const AVATAR_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;

export function avatarFileProblem(file: Pick<Blob, 'type' | 'size'>): string | null {
  if (!(AVATAR_UPLOAD_TYPES as readonly string[]).includes(file.type))
    return 'MEDIA.TYPE_NOT_ALLOWED';
  if (file.size > AVATAR_UPLOAD_MAX_BYTES) return 'MEDIA.SIZE_EXCEEDED';
  return null;
}

export function chosenPresetId(
  avatar: AvatarRef | undefined,
  presets: readonly { id: string; mediaId: string }[],
): string {
  if (avatar?.source !== 'PRESET') return '';
  return presets.find((preset) => preset.mediaId === avatar.mediaId)?.id ?? '';
}
