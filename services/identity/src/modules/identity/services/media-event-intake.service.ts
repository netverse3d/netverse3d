import { Injectable, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { EventConsumer, EventContracts, InvalidEventError, readEnvelope } from '@netverse/nest-kit';
import { deletedMediaOf, MEDIA_EVENT_SOURCE } from '../domain/media-events';
import { PrincipalRepository } from '../repositories/principal.repository';

@Injectable()
export class MediaEventIntakeService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly contract = EventContracts.forService(MEDIA_EVENT_SOURCE, { required: true });

  constructor(
    private readonly consumer: EventConsumer,
    private readonly principals: PrincipalRepository,
  ) {}

  onApplicationBootstrap(): Promise<void> {
    return this.consumer.start((payload) => this.handle(payload));
  }

  onModuleDestroy(): Promise<void> {
    return this.consumer.stop();
  }

  async handle(payload: Buffer): Promise<void> {
    const event = readEnvelope(payload);
    if (event.source !== MEDIA_EVENT_SOURCE) {
      throw new InvalidEventError(`events from ${event.source} are not listened to`);
    }
    this.contract.assertValid(event);
    const mediaId = deletedMediaOf(event);
    if (mediaId) await this.principals.forgetAvatarMedia(mediaId);
  }
}
