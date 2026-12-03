import { Injectable } from '@nestjs/common';
import { KeysService } from '../../keys/services/keys.service';
import { OtpRepository } from '../repositories/otp.repository';
import { SessionRepository } from '../repositories/session.repository';

@Injectable()
export class IdentityCleanupService {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly otps: OtpRepository,
    private readonly keys: KeysService,
  ) {}

  async removeExpired(): Promise<number> {
    const now = new Date();
    const [sessions, otps, keys] = await Promise.all([
      this.sessions.deleteExpired(now),
      this.otps.deleteExpired(now),
      this.keys.retireExpired(),
    ]);
    return sessions + otps + keys;
  }
}
