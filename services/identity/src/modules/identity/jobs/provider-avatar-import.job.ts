import { Injectable } from '@nestjs/common';
import { LockedJob } from '@netverse/nest-kit';
import { AppConfig } from '../../../config/app-config';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { ProviderAvatarImportService } from '../services/provider-avatar-import.service';

const AVATAR_IMPORT_LOCK_ID = 7203;

@Injectable()
export class ProviderAvatarImportJob extends LockedJob {
  constructor(
    prisma: PrismaService,
    config: AppConfig,
    private readonly importer: ProviderAvatarImportService,
  ) {
    super(
      prisma,
      AVATAR_IMPORT_LOCK_ID,
      config.jobs.avatarImportIntervalSeconds * 1000,
      config.jobs.enabled,
    );
  }

  protected work(): Promise<number> {
    return this.importer.importPending();
  }
}
