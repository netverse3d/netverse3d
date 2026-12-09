import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import type { DbTransaction } from './principal.repository';

@Injectable()
export class UsernameRepository {
  constructor(private readonly prisma: PrismaService) {}

  async ownerOf(username: string): Promise<string | null> {
    const row = await this.prisma.principal.findUnique({
      where: { username },
      select: { id: true },
    });
    return row?.id ?? null;
  }

  async lockNames(usernames: string[], transaction: DbTransaction): Promise<void> {
    for (const username of [...new Set(usernames)].sort()) {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`username:${username}`}))`;
    }
  }

  async holderOf(username: string, now: Date, transaction?: DbTransaction): Promise<string | null> {
    const row = await (transaction ?? this.prisma).usernameHold.findFirst({
      where: { username, releasesAt: { gt: now } },
      select: { principalId: true },
    });
    return row?.principalId ?? null;
  }

  async hold(
    username: string,
    principalId: string,
    releasesAt: Date,
    transaction: DbTransaction,
  ): Promise<void> {
    await transaction.usernameHold.upsert({
      where: { username },
      create: { username, principalId, releasesAt },
      update: { principalId, releasesAt },
    });
  }

  async release(username: string, transaction: DbTransaction): Promise<void> {
    await transaction.usernameHold.deleteMany({ where: { username } });
  }

  async purgeReleased(now: Date): Promise<number> {
    const { count } = await this.prisma.usernameHold.deleteMany({
      where: { releasesAt: { lte: now } },
    });
    return count;
  }
}
