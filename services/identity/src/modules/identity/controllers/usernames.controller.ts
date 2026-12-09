import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Actor } from '@netverse/nest-kit';
import { ApiEnvelope, CurrentActor } from '@netverse/nest-kit';
import { UsernameParamDto } from '../dto/identity-request.dto';
import { UsernameAvailabilityDto } from '../dto/identity-response.dto';
import { UsernameService } from '../services/username.service';

@ApiTags('usernames')
@Controller('usernames')
export class UsernamesController {
  constructor(private readonly usernames: UsernameService) {}

  @Get(':username/availability')
  @ApiOperation({ summary: 'Whether the signed-in account can take this username' })
  @ApiEnvelope(UsernameAvailabilityDto)
  availability(
    @Param() params: UsernameParamDto,
    @CurrentActor() actor: Actor,
  ): Promise<UsernameAvailabilityDto> {
    return this.usernames.availability(params.username, actor.subject);
  }
}
