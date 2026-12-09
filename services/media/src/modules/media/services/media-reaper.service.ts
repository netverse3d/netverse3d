import { Injectable, Logger } from '@nestjs/common';
import { AppConfig } from '../../../config/app-config';
import { StorageService } from '../../../infrastructure/storage/storage.service';
import { storedObjectKeys } from '../domain/avatar-image';
import { MediaRepository, MediaRow } from '../repositories/media.repository';

const BATCH_SIZE = 100;

@Injectable()
export class MediaReaperService {
  private readonly logger = new Logger(MediaReaperService.name);

  constructor(
    private readonly config: AppConfig,
    private readonly storage: StorageService,
    private readonly repository: MediaRepository,
  ) {}

  async removePending(): Promise<number> {
    const cutoff = new Date(Date.now() - this.config.jobs.pendingExpirySeconds * 1000);
    const rows = await this.repository.findStalePending(cutoff, BATCH_SIZE);
    return this.forEachRemoved(rows, (row) => this.repository.purge(row.id));
  }

  async removeTemporary(): Promise<number> {
    const now = new Date();
    const rows = await this.repository.findExpiredTemporary(now, BATCH_SIZE);
    return this.forEachRemoved(rows, (row) => this.repository.markHardDeleted(row.id, now));
  }

  async removeDeleted(): Promise<number> {
    const now = new Date();
    const cutoff = new Date(now.getTime() - this.config.jobs.hardDeleteGraceSeconds * 1000);
    const rows = await this.repository.findReadyForHardDelete(cutoff, now, BATCH_SIZE);
    return this.forEachRemoved(rows, (row) =>
      this.repository.markHardDeleted(row.id, row.deletedAt ?? now),
    );
  }

  private async forEachRemoved(
    rows: MediaRow[],
    onRemoved: (row: MediaRow) => Promise<void>,
  ): Promise<number> {
    let processed = 0;
    for (const row of rows) {
      try {
        for (const key of storedObjectKeys(row)) {
          await this.storage.remove(row.bucket, key);
        }
      } catch (error) {
        this.logger.warn(
          `could not remove ${row.bucket}/${row.objectKey}: ${error instanceof Error ? error.message : String(error)}`,
        );
        continue;
      }
      await onRemoved(row);
      processed += 1;
    }
    if (processed > 0) this.logger.log(`processed ${processed} media objects`);
    return processed;
  }
}
