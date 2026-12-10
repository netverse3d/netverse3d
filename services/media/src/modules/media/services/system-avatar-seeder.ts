import { Injectable } from '@nestjs/common';
import { avatarPresetMediaId } from '@netverse/nest-kit';
import { isDeepStrictEqual } from 'node:util';
import { StorageObjectMissingError } from '../../../infrastructure/storage/storage.errors';
import { StorageService } from '../../../infrastructure/storage/storage.service';
import { AVATAR_CONTENT_TYPE, AVATAR_SIZES } from '../domain/avatar-image';
import {
  AVATAR_PRESET_CREATOR,
  AVATAR_PRESET_OWNER_TYPE,
  type LoadedPreset,
  presetObjectKey,
} from '../domain/system-avatars';
import { MediaRepository, MediaRow } from '../repositories/media.repository';

export interface SeedReport {
  created: number;
  updated: number;
  unchanged: number;
}

function checksumsOf(preset: LoadedPreset): Record<string, string> {
  return Object.fromEntries(AVATAR_SIZES.map((size) => [size, preset.images[size].sha256]));
}

@Injectable()
export class SystemAvatarSeeder {
  constructor(
    private readonly repository: MediaRepository,
    private readonly storage: StorageService,
  ) {}

  async seed(presets: LoadedPreset[]): Promise<SeedReport> {
    const report: SeedReport = { created: 0, updated: 0, unchanged: 0 };
    const bucket = this.storage.permanentBucket('PUBLIC');
    for (const preset of presets) {
      const id = avatarPresetMediaId(preset.id);
      const existing = await this.repository.findById(id);
      if (existing && (await this.isCurrent(existing, preset, bucket))) {
        report.unchanged += 1;
        continue;
      }
      for (const size of AVATAR_SIZES) {
        await this.storage.write(
          bucket,
          presetObjectKey(preset.id, size),
          preset.images[size].body,
          AVATAR_CONTENT_TYPE,
        );
      }
      await this.save(id, preset, bucket, existing);
      report[existing ? 'updated' : 'created'] += 1;
    }
    return report;
  }

  private async isCurrent(media: MediaRow, preset: LoadedPreset, bucket: string): Promise<boolean> {
    const stored = media.metadata as { sha256?: unknown } | null;
    if (
      media.status !== 'ACTIVE' ||
      media.bucket !== bucket ||
      media.objectKey !== presetObjectKey(preset.id) ||
      !isDeepStrictEqual(stored?.sha256, checksumsOf(preset))
    ) {
      return false;
    }
    for (const size of AVATAR_SIZES) {
      try {
        await this.storage.stat(bucket, presetObjectKey(preset.id, size));
      } catch (error) {
        if (error instanceof StorageObjectMissingError) return false;
        throw error;
      }
    }
    return true;
  }

  private save(
    id: string,
    preset: LoadedPreset,
    bucket: string,
    existing: MediaRow | null,
  ): Promise<MediaRow> {
    const size = BigInt(preset.images[256].body.length);
    const fields = {
      bucket,
      objectKey: presetObjectKey(preset.id),
      contentType: AVATAR_CONTENT_TYPE,
      declaredSizeBytes: size,
      actualSizeBytes: size,
      status: 'ACTIVE' as const,
      completedAt: new Date(),
      deletedAt: null,
      hardDeletedAt: null,
      metadata: { sha256: checksumsOf(preset) },
    };
    return this.repository.transaction((transaction) =>
      existing
        ? this.repository.update(id, fields, transaction)
        : this.repository.create(
            {
              ...fields,
              id,
              mediaClass: 'SYSTEM_ASSET',
              purpose: 'AVATAR',
              tenantId: null,
              ownerType: AVATAR_PRESET_OWNER_TYPE,
              ownerId: preset.id,
              originalFilename: `${preset.id}.webp`,
              visibility: 'PUBLIC',
              lifecycle: 'PERMANENT',
              moderationStatus: 'NOT_REQUIRED',
              createdBy: AVATAR_PRESET_CREATOR,
            },
            transaction,
          ),
    );
  }
}
