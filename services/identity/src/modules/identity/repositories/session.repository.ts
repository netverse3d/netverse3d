import { Injectable } from '@nestjs/common';
import { Principal, RefreshToken, Session } from '../../../infrastructure/prisma/client';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { DbTransaction } from './principal.repository';

export type SessionRow = Session;
export type RefreshWithSession = RefreshToken & { session: Session & { principal: Principal } };

export interface NewSession {
  principalId: string;
  tenantId: string | null;
  ip: string | null;
  userAgent: string | null;
  expiresAt: Date;
}

@Injectable()
export class SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async touchPrincipalSession(
    sessionId: string,
    principalId: string,
    transaction: DbTransaction,
  ): Promise<boolean> {
    const { count } = await transaction.session.updateMany({
      where: { id: sessionId, principalId, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { lastUsedAt: new Date() },
    });
    return count === 1;
  }

  async currentBrowserBinding(browserHash: string): Promise<string | null> {
    const binding = await this.prisma.browserSessionBinding.findUnique({ where: { browserHash } });
    return binding?.sessionId ?? null;
  }

  async lockBrowserBinding(
    browserHash: string,
    expiresAt: Date,
    transaction: DbTransaction,
    expected?: { previousSessionId: string | null; isActive: boolean },
  ): Promise<boolean> {
    await transaction.$executeRaw`INSERT INTO browser_session_bindings (browser_hash, expires_at)
      VALUES (${browserHash}, ${expiresAt})
      ON CONFLICT (browser_hash) DO UPDATE SET expires_at = EXCLUDED.expires_at`;
    const binding = await transaction.browserSessionBinding.findUniqueOrThrow({
      where: { browserHash },
    });
    if (expected && binding.sessionId !== expected.previousSessionId) return false;
    if (binding.sessionId) {
      const now = new Date();
      const active = await transaction.session.updateMany({
        where: { id: binding.sessionId, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now },
      });
      if (expected && expected.isActive !== (active.count === 1)) return false;
    }
    return true;
  }

  async bindBrowserSession(
    browserHash: string,
    sessionId: string,
    expiresAt: Date,
    transaction: DbTransaction,
  ): Promise<void> {
    await transaction.browserSessionBinding.update({
      where: { browserHash },
      data: { sessionId, expiresAt },
    });
  }

  createSession(data: NewSession, transaction: DbTransaction): Promise<SessionRow> {
    return transaction.session.create({ data });
  }

  async createRefreshToken(
    sessionId: string,
    tokenHash: string,
    expiresAt: Date,
    transaction: DbTransaction,
  ): Promise<void> {
    await transaction.refreshToken.create({ data: { sessionId, tokenHash, expiresAt } });
  }

  findRefresh(tokenHash: string): Promise<RefreshWithSession | null> {
    return this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { session: { include: { principal: true } } },
    });
  }

  async markRefreshUsed(id: string, now: Date, transaction: DbTransaction): Promise<boolean> {
    const { count } = await transaction.refreshToken.updateMany({
      where: { id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    return count === 1;
  }

  async touchActive(sessionId: string, now: Date, transaction: DbTransaction): Promise<boolean> {
    const { count } = await transaction.session.updateMany({
      where: { id: sessionId, revokedAt: null, expiresAt: { gt: now } },
      data: { lastUsedAt: now },
    });
    return count === 1;
  }

  findById(id: string): Promise<SessionRow | null> {
    return this.prisma.session.findUnique({ where: { id } });
  }

  findActiveWithPrincipal(id: string): Promise<(SessionRow & { principal: Principal }) | null> {
    return this.prisma.session.findFirst({
      where: { id, revokedAt: null, expiresAt: { gt: new Date() } },
      include: { principal: true },
    });
  }

  listActive(principalId: string): Promise<SessionRow[]> {
    return this.prisma.session.findMany({
      where: { principalId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: 'desc' },
    });
  }

  async revoke(id: string, principalId: string): Promise<boolean> {
    const { count } = await this.prisma.session.updateMany({
      where: { id, principalId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count === 1;
  }

  async revokeById(id: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAll(principalId: string, transaction?: DbTransaction): Promise<void> {
    await (transaction ?? this.prisma).session.updateMany({
      where: { principalId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async deleteExpired(before: Date): Promise<number> {
    const [sessions, bindings] = await Promise.all([
      this.prisma.session.deleteMany({ where: { expiresAt: { lt: before } } }),
      this.prisma.browserSessionBinding.deleteMany({ where: { expiresAt: { lt: before } } }),
    ]);
    return sessions.count + bindings.count;
  }
}
