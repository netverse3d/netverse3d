import { Injectable } from '@nestjs/common';
import { BrowserOAuthRepository } from '../repositories/browser-oauth.repository';
import { KeysService } from '../../keys/services/keys.service';
import { OtpRepository } from '../repositories/otp.repository';
import { SessionRepository } from '../repositories/session.repository';
import { UsernameRepository } from '../repositories/username.repository';

@Injectable()
export class IdentityCleanupService {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly otps: OtpRepository,
    private readonly keys: KeysService,
    private readonly oauth: BrowserOAuthRepository,
    private readonly usernames: UsernameRepository,
  ) {}

  async removeExpired(): Promise<number> {
    const now = new Date();
    const [sessions, otps, keys, oauth, holds] = await Promise.all([
      this.sessions.deleteExpired(now),
      this.otps.deleteExpired(now),
      this.keys.retireExpired(),
      this.oauth.deleteExpired(now),
      this.usernames.purgeReleased(now),
    ]);
    return sessions + otps + keys + oauth + holds;
  }
}
