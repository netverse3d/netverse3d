import {
  createServiceEventConsumer,
  EventConsumer,
  KafkaWiring,
  ProcessedEvents,
} from '@netverse/nest-kit';
import { AppConfig } from '../../config/app-config';
import { listenedSources } from './domain/event-reactions';

export function createEventConsumer(
  config: AppConfig,
  processed: ProcessedEvents,
  kafka?: KafkaWiring,
): EventConsumer {
  return createServiceEventConsumer(
    {
      transport: config.events.transport,
      brokers: config.events.brokers,
      consumerGroup: config.events.consumerGroup,
      clientId: config.service.name,
      sources: listenedSources(),
    },
    processed,
    kafka,
  );
}
