import { createHash } from 'node:crypto';

const AVATAR_PRESET_COUNT = 24;
const AVATAR_PRESET_NAMESPACE = 'a4f3c1d2-6b7e-4f80-9c1a-2d3e4f5a6b7c';

export const AVATAR_PRESET_IDS: readonly string[] = Object.freeze(
  Array.from(
    { length: AVATAR_PRESET_COUNT },
    (_, index) => `preset-${String(index + 1).padStart(2, '0')}`,
  ),
);

function uuidV5(namespace: string, name: string): string {
  const hash = createHash('sha1')
    .update(Buffer.from(namespace.replace(/-/g, ''), 'hex'))
    .update(name)
    .digest();
  hash.writeUInt8((hash.readUInt8(6) & 0x0f) | 0x50, 6);
  hash.writeUInt8((hash.readUInt8(8) & 0x3f) | 0x80, 8);
  const hex = hash.subarray(0, 16).toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

export function avatarPresetMediaId(presetId: string): string {
  return uuidV5(AVATAR_PRESET_NAMESPACE, presetId);
}

export function assignedAvatarPreset(accountId: string): string {
  const bucket =
    createHash('sha256').update(accountId.toLowerCase()).digest().readUInt32BE(0) %
    AVATAR_PRESET_IDS.length;
  return AVATAR_PRESET_IDS[bucket] as string;
}
