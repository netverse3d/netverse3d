import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AVATAR_SIZES, type AvatarSize, avatarVariantKey } from './avatar-image';

export const AVATAR_PRESET_OWNER_TYPE = 'avatar-preset';
export const AVATAR_PRESET_CREATOR = 'system:avatar-presets';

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
