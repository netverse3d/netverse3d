import { Injectable } from '@nestjs/common';
import type { BrowserOAuthAttempt, Prisma } from '../../../infrastructure/prisma/client';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import type { DbTransaction } from './principal.repository';

export type BrowserOAuthAttemptRow = BrowserOAuthAttempt;

@Injectable()
export class BrowserOAuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.BrowserOAuthAttemptCreateInput): Promise<void> {
    await this.prisma.browserOAuthAttempt.create({ data });
  }

  read(stateHash: string, transaction?: DbTransaction): Promise<BrowserOAuthAttemptRow | null> {
    return (transaction ?? this.prisma).browserOAuthAttempt.findUnique({ where: { stateHash } });
  }

  async claimExchange(stateHash: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.browserOAuthAttempt.updateMany({
      where: { stateHash, expiresAt: { gt: now }, exchangedAt: null },
      data: { exchangedAt: now },
    });
    return count === 1;
  }

  async patch(
    stateHash: string,
    data: Prisma.BrowserOAuthAttemptUpdateInput,
    transaction?: DbTransaction,
  ): Promise<void> {
    await (transaction ?? this.prisma).browserOAuthAttempt.update({ where: { stateHash }, data });
  }

  async issueCode(
    transaction: DbTransaction,
    { stateHash, principalId }: BrowserOAuthAttemptRow,
    now: Date,
    cutoff: Date,
    maxAttempts: number,
    otpHash: string,
  ): Promise<boolean> {
    const recent = await transaction.browserOAuthAttempt.findFirst({
      where: { principalId, otpIssuedAt: { gt: cutoff } },
      select: { stateHash: true },
    });
    if (recent) return false;
    const { count } = await transaction.browserOAuthAttempt.updateMany({
      where: {
        stateHash,
        consumedAt: null,
        expiresAt: { gt: now },
        otpAttempts: { lt: maxAttempts },
      },
      data: { otpHash, otpIssuedAt: now },
    });
    return count === 1;
  }

  async rejectCode(stateHash: string, maxAttempts: number): Promise<void> {
    await this.prisma.browserOAuthAttempt.updateMany({
      where: { stateHash, consumedAt: null, otpAttempts: { lt: maxAttempts } },
      data: { otpAttempts: { increment: 1 } },
    });
  }

  async deleteExpired(now: Date): Promise<number> {
    const { count } = await this.prisma.browserOAuthAttempt.deleteMany({
      where: { expiresAt: { lte: now } },
    });
    return count;
  }
}
