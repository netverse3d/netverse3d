import { Injectable } from '@nestjs/common';
import { AppException } from '@netverse/nest-kit';
import { AppConfig } from '../../../config/app-config';
import { normalizeUsername, usernameProblem } from '../domain/username';
import { UsernameAvailabilityDto } from '../dto/identity-response.dto';
import { IdentityErrorCode } from '../identity-error-codes';
import { PrincipalRepository, PrincipalRow } from '../repositories/principal.repository';
import { UsernameRepository } from '../repositories/username.repository';

const DAY_MS = 86_400_000;
const UNIQUE_VIOLATION = 'P2002';

@Injectable()
export class UsernameService {
  constructor(
    private readonly config: AppConfig,
    private readonly principals: PrincipalRepository,
    private readonly usernames: UsernameRepository,
  ) {}

  changeableAt(principal: Pick<PrincipalRow, 'username' | 'usernameChangedAt'>): Date | null {
    if (principal.username === null || principal.usernameChangedAt === null) return null;
    return new Date(principal.usernameChangedAt.getTime() + this.holdMs());
  }

  async availability(raw: string, principalId: string): Promise<UsernameAvailabilityDto> {
    const username = normalizeUsername(raw);
    const problem = usernameProblem(username, this.config.username.reserved);
    if (problem) return { username, available: false, reason: problem };
    const owner = await this.usernames.ownerOf(username);
    if (owner !== null && owner !== principalId) {
      return { username, available: false, reason: 'taken' };
    }
    const holder = await this.usernames.holderOf(username, new Date());
    if (holder !== null && holder !== principalId) {
      return { username, available: false, reason: 'held' };
    }
    return { username, available: true, reason: null };
  }

  async set(principalId: string, raw: string): Promise<void> {
    const username = normalizeUsername(raw);
    const problem = usernameProblem(username, this.config.username.reserved);
    if (problem === 'invalid') throw new AppException(IdentityErrorCode.USERNAME_INVALID);
    if (problem === 'reserved') throw new AppException(IdentityErrorCode.USERNAME_RESERVED);
    const now = new Date();
    try {
      await this.principals.transaction(async (transaction) => {
        const principal = await this.principals.lockAndFind(principalId, transaction);
        if (!principal) throw new AppException(IdentityErrorCode.PRINCIPAL_NOT_FOUND);
        if (principal.username === username) return;
        const changeableAt = this.changeableAt(principal);
        if (changeableAt !== null && now < changeableAt) {
          throw new AppException(IdentityErrorCode.USERNAME_CHANGE_TOO_SOON);
        }
        const previous = principal.username;
        await this.usernames.lockNames(previous ? [previous, username] : [username], transaction);
        const holder = await this.usernames.holderOf(username, now, transaction);
        if (holder !== null && holder !== principalId) {
          throw new AppException(IdentityErrorCode.USERNAME_HELD);
        }
        if (previous !== null) {
          await this.usernames.hold(
            previous,
            principalId,
            new Date(now.getTime() + this.holdMs()),
            transaction,
          );
        }
        await this.usernames.release(username, transaction);
        await this.principals.update(
          principalId,
          { username, usernameChangedAt: previous === null ? null : now },
          transaction,
        );
      });
    } catch (error) {
      if ((error as { code?: string } | null)?.code === UNIQUE_VIOLATION) {
        throw new AppException(IdentityErrorCode.USERNAME_TAKEN);
      }
      throw error;
    }
  }

  private holdMs(): number {
    return this.config.username.changeDays * DAY_MS;
  }
}
