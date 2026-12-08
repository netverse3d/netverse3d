import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../../config/app-config';
import { LockedJob } from '@netverse/nest-kit';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { IdentityCleanupService } from '../services/identity-cleanup.service';

const CLEANUP_LOCK_ID = 7202;

@Injectable()
export class IdentityCleanupJob extends LockedJob {
  constructor(
    prisma: PrismaService,
    config: AppConfig,
    private readonly cleanup: IdentityCleanupService,
  ) {
    super(prisma, CLEANUP_LOCK_ID, config.jobs.cleanupIntervalSeconds * 1000, config.jobs.enabled);
  }

  protected work(): Promise<number> {
    return this.cleanup.removeExpired();
  }
}
