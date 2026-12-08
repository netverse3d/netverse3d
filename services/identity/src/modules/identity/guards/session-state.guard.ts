import { CanActivate, Injectable } from '@nestjs/common';
import { currentActor } from '@netverse/nest-kit';
import { TokenService } from '../services/token.service';

@Injectable()
export class SessionStateGuard implements CanActivate {
  constructor(private readonly tokens: TokenService) {}

  async canActivate(): Promise<boolean> {
    const actor = currentActor();
    if (!actor?.sessionId) {
      return true;
    }
    await this.tokens.assertSessionCurrent(actor.sessionId, actor.tokenVersion);
    return true;
  }
}
