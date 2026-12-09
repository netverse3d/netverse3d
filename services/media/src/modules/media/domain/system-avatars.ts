import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AVATAR_SIZES, type AvatarSize, avatarVariantKey } from './avatar-image';

export const AVATAR_PRESET_OWNER_TYPE = 'avatar-preset';
export const AVATAR_PRESET_CREATOR = 'system:avatar-presets';
const AVATAR_PRESET_NAMESPACE = 'a4f3c1d2-6b7e-4f80-9c1a-2d3e4f5a6b7c';

export interface PresetImage {
  body: Buffer;
  sha256: string;
}

export interface LoadedPreset {
  id: string;
  images: Record<AvatarSize, PresetImage>;
}

interface ManifestEntry {
  id: string;
  images: Record<string, { file: string; sha256: string }>;
}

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

export function presetMediaId(presetId: string): string {
  return uuidV5(AVATAR_PRESET_NAMESPACE, presetId);
}

export function presetObjectKey(presetId: string, size: AvatarSize = 256): string {
  return avatarVariantKey(
    `_/${AVATAR_PRESET_OWNER_TYPE}/${encodeURIComponent(presetId)}/source`,
    size,
  );
}

export function loadPresetManifest(dir: string): LoadedPreset[] {
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as {
    presets: ManifestEntry[];
  };
  const problems: string[] = [];
  const presets = manifest.presets.map(({ id, images }) => {
    const loaded = {} as Record<AvatarSize, PresetImage>;
    for (const size of AVATAR_SIZES) {
      const entry = images[size];
      if (!entry) {
        problems.push(`${id}: no ${size} px image`);
        continue;
      }
      const path = join(dir, entry.file);
      if (!existsSync(path)) {
        problems.push(`${entry.file}: missing`);
        continue;
      }
      const body = readFileSync(path);
      const sha256 = createHash('sha256').update(body).digest('hex');
      if (sha256 !== entry.sha256) {
        problems.push(`${entry.file}: checksum does not match the manifest`);
        continue;
      }
      loaded[size] = { body, sha256 };
    }
    return { id, images: loaded };
  });
  if (problems.length > 0) {
    throw new Error(`avatar preset manifest in ${dir} is not usable:\n${problems.join('\n')}`);
  }
  return presets;
}
