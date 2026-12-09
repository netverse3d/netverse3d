import { Injectable } from '@nestjs/common';
import { AppException } from '@netverse/nest-kit';
import { playerKey, publicPlayer } from '../domain/public-player';
import { PublicPlayerDto } from '../dto/identity-response.dto';
import { IdentityErrorCode } from '../identity-error-codes';
import { PrincipalRepository } from '../repositories/principal.repository';

@Injectable()
export class PublicProfileService {
  constructor(private readonly principals: PrincipalRepository) {}

  async find(raw: string): Promise<PublicPlayerDto> {
    const key = playerKey(raw);
    const source = key ? await this.principals.findPublic(key) : null;
    if (!source) throw new AppException(IdentityErrorCode.PLAYER_NOT_FOUND);
    const lookup = publicPlayer(source);
    if (lookup.kind === 'locked') throw new AppException(IdentityErrorCode.PLAYER_LOCKED);
    return lookup.profile;
  }
}
