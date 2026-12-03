import { Injectable } from '@nestjs/common';
import { LockedJob } from '@netverse/nest-kit';
import { AppConfig } from '../../../config/app-config';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { MediaReaperService } from '../services/media-reaper.service';

const PENDING_LOCK_ID = 7101;
const TEMPORARY_LOCK_ID = 7102;
const HARD_DELETE_LOCK_ID = 7103;

@Injectable()
export class PendingReaper extends LockedJob {
  constructor(
    prisma: PrismaService,
    config: AppConfig,
    private readonly reaper: MediaReaperService,
  ) {
    super(prisma, PENDING_LOCK_ID, config.jobs.reaperIntervalSeconds * 1000, config.jobs.enabled);
  }

  protected work(): Promise<number> {
    return this.reaper.removePending();
  }
}

@Injectable()
export class TemporaryReaper extends LockedJob {
  constructor(
    prisma: PrismaService,
    config: AppConfig,
    private readonly reaper: MediaReaperService,
  ) {
    super(prisma, TEMPORARY_LOCK_ID, config.jobs.reaperIntervalSeconds * 1000, config.jobs.enabled);
  }

  protected work(): Promise<number> {
    return this.reaper.removeTemporary();
  }
}

@Injectable()
export class HardDeleteReaper extends LockedJob {
  constructor(
    prisma: PrismaService,
    config: AppConfig,
    private readonly reaper: MediaReaperService,
  ) {
    super(
      prisma,
      HARD_DELETE_LOCK_ID,
      config.jobs.reaperIntervalSeconds * 1000,
      config.jobs.enabled,
    );
  }

  protected work(): Promise<number> {
    return this.reaper.removeDeleted();
  }
}
