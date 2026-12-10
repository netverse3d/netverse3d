import { Controller, Get, HttpStatus, Param } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, getSchemaPath } from '@nestjs/swagger';
import { ApiEnvelope, ApiErrorResponseDto } from '@netverse/nest-kit';
import { PlayerParamDto } from '../dto/identity-request.dto';
import { PublicPlayerDto } from '../dto/identity-response.dto';
import { PublicProfileService } from '../services/public-profile.service';

const errorSchema = { $ref: getSchemaPath(ApiErrorResponseDto) };

@ApiTags('players')
@Controller('players')
export class PlayersController {
  constructor(private readonly profiles: PublicProfileService) {}

  @Get(':player')
  @ApiOperation({ summary: 'Public profile of a player by account id or username' })
  @ApiEnvelope(PublicPlayerDto)
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'IDENTITY.PLAYER_LOCKED when an administrator locked the account',
    schema: errorSchema,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'IDENTITY.PLAYER_NOT_FOUND',
    schema: errorSchema,
  })
  profile(@Param() params: PlayerParamDto): Promise<PublicPlayerDto> {
    return this.profiles.find(params.player);
  }
}
