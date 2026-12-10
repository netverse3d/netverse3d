import { Injectable } from '@nestjs/common';
import {
  ExternalIdentity,
  Membership,
  Prisma,
  Principal,
  Role,
} from '../../../infrastructure/prisma/client';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import type { PlayerKey, PublicPlayerSource } from '../domain/public-player';

export type PrincipalRow = Principal;
export type ExternalIdentityRow = ExternalIdentity;
export type DbTransaction = Prisma.TransactionClient;
export type MembershipWithRoles = Membership & {
  roles: { role: Role }[];
  tenant: { status: string };
};

export interface NewPrincipal {
  email: string | null;
  emailVerifiedAt?: Date | null;
  passwordHash?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  isPlatformAdmin?: boolean;
}

export interface NewExternalIdentity {
  principalId: string;
  provider: ExternalIdentity['provider'];
  providerSubject: string;
  email: string | null;
}

@Injectable()
export class PrincipalRepository {
  constructor(private readonly prisma: PrismaService) {}

  transaction<T>(work: (transaction: DbTransaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(work);
  }

  findById(id: string): Promise<PrincipalRow | null> {
    return this.prisma.principal.findUnique({ where: { id } });
  }

  async lockAndFind(id: string, transaction: DbTransaction): Promise<PrincipalRow | null> {
    await transaction.$queryRaw`SELECT id FROM principals WHERE id = ${id}::uuid FOR UPDATE`;
    return transaction.principal.findUnique({ where: { id } });
  }

  findPublic(key: PlayerKey): Promise<PublicPlayerSource | null> {
    return this.prisma.principal.findUnique({
      where: 'id' in key ? { id: key.id } : { username: key.username },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarSource: true,
        avatarMediaId: true,
        providerAvatarMediaId: true,
        status: true,
        createdAt: true,
      },
    });
  }

  findByEmail(email: string): Promise<PrincipalRow | null> {
    return this.prisma.principal.findUnique({ where: { email } });
  }

  findPendingProviderAvatars(take: number): Promise<PrincipalRow[]> {
    return this.prisma.principal.findMany({
      where: { avatarUrl: { not: null }, providerAvatarMediaId: null, status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
      take,
    });
  }

  async queueProviderAvatar(
    id: string,
    avatarUrl: string,
    transaction?: DbTransaction,
  ): Promise<void> {
    await (transaction ?? this.prisma).principal.updateMany({
      where: { id, providerAvatarMediaId: null },
      data: { avatarUrl, avatarImportAttempts: 0 },
    });
  }

  async forgetAvatarMedia(mediaId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.principal.updateMany({
        where: { avatarMediaId: mediaId },
        data: { avatarSource: null, avatarMediaId: null },
      }),
      this.prisma.principal.updateMany({
        where: { providerAvatarMediaId: mediaId, avatarSource: 'PROVIDER' },
        data: { avatarSource: null },
      }),
      this.prisma.principal.updateMany({
        where: { providerAvatarMediaId: mediaId },
        data: { providerAvatarMediaId: null },
      }),
    ]);
  }

  countPlatformAdmins(): Promise<number> {
    return this.prisma.principal.count({ where: { isPlatformAdmin: true } });
  }

  create(data: NewPrincipal, transaction: DbTransaction): Promise<PrincipalRow> {
    return transaction.principal.create({ data });
  }

  update(
    id: string,
    data: Prisma.PrincipalUncheckedUpdateInput,
    transaction?: DbTransaction,
  ): Promise<PrincipalRow> {
    return (transaction ?? this.prisma).principal.update({ where: { id }, data });
  }

  async registerFailedLogin(id: string, maxFailures: number, lockedUntil: Date): Promise<void> {
    const now = new Date();
    await this.prisma.$executeRaw`
      UPDATE principals
      SET failed_logins = CASE WHEN failed_logins + 1 >= ${maxFailures} THEN 0 ELSE failed_logins + 1 END,
          locked_until = CASE WHEN failed_logins + 1 >= ${maxFailures} THEN ${lockedUntil} ELSE locked_until END,
          updated_at = ${now}
      WHERE id = ${id}::uuid AND (locked_until IS NULL OR locked_until <= ${now})
    `;
  }

  findExternal(
    provider: ExternalIdentity['provider'],
    providerSubject: string,
  ): Promise<(ExternalIdentityRow & { principal: PrincipalRow }) | null> {
    return this.prisma.externalIdentity.findUnique({
      where: { provider_providerSubject: { provider, providerSubject } },
      include: { principal: true },
    });
  }

  listExternal(principalId: string, transaction?: DbTransaction): Promise<ExternalIdentityRow[]> {
    return (transaction ?? this.prisma).externalIdentity.findMany({
      where: { principalId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createExternal(data: NewExternalIdentity, transaction?: DbTransaction): Promise<void> {
    await (transaction ?? this.prisma).externalIdentity.create({ data });
  }

  async deleteExternal(
    principalId: string,
    provider: ExternalIdentity['provider'],
    transaction?: DbTransaction,
  ): Promise<number> {
    const { count } = await (transaction ?? this.prisma).externalIdentity.deleteMany({
      where: { principalId, provider },
    });
    return count;
  }

  findMembership(principalId: string, tenantId: string): Promise<MembershipWithRoles | null> {
    return this.prisma.membership.findUnique({
      where: { principalId_tenantId: { principalId, tenantId } },
      include: { roles: { include: { role: true } }, tenant: { select: { status: true } } },
    });
  }

  listMemberships(
    principalId: string,
  ): Promise<
    (Membership & { tenant: { id: string; slug: string; name: string }; roles: { role: Role }[] })[]
  > {
    return this.prisma.membership.findMany({
      where: { principalId, status: 'ACTIVE', tenant: { status: 'ACTIVE' } },
      include: {
        tenant: { select: { id: true, slug: true, name: true } },
        roles: { include: { role: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }
}
