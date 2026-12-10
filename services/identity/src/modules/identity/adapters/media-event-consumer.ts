import { createServiceEventConsumer, EventConsumer, ProcessedEvents } from '@netverse/nest-kit';
import { AppConfig } from '../../../config/app-config';
import { MEDIA_EVENT_SOURCE } from '../domain/media-events';

export function createMediaEventConsumer(
  config: AppConfig,
  processed: ProcessedEvents,
): EventConsumer {
  return createServiceEventConsumer(
    {
      transport: config.events.transport,
      brokers: config.events.brokers,
      consumerGroup: config.events.consumerGroup,
      clientId: config.service.name,
      sources: [MEDIA_EVENT_SOURCE],
    },
    processed,
  );
}
