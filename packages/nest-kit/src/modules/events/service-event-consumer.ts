import {
  connectProducer,
  deadLetterSinkOf,
  KafkaSettings,
  SubscriptionSettings,
  subscribeToTopics,
} from '../../infrastructure/kafka/kafka-client';
import { EventProducer } from '../outbox/adapters/kafka-event-publisher';
import { topicFor } from '../outbox/domain/event-topic';
import {
  EventSubscription,
  KafkaEventConsumer,
  MessageHandler,
  ProcessedEvents,
} from './adapters/kafka-event-consumer';
import { NoneEventConsumer } from './adapters/none-event-consumer';
import { EventConsumer } from './ports/event-consumer';

export interface KafkaWiring {
  subscribe(settings: SubscriptionSettings, handler: MessageHandler): Promise<EventSubscription>;
  connectProducer(settings: KafkaSettings): Promise<EventProducer>;
}

export interface ServiceEventSettings {
  transport: 'none' | 'kafka';
  brokers: string[];
  consumerGroup: string;
  clientId: string;
  sources: readonly string[];
}

const REAL_KAFKA: KafkaWiring = { subscribe: subscribeToTopics, connectProducer };

export function createServiceEventConsumer(
  settings: ServiceEventSettings,
  processed: ProcessedEvents,
  kafka: KafkaWiring = REAL_KAFKA,
): EventConsumer {
  if (settings.transport !== 'kafka') {
    return new NoneEventConsumer();
  }
  const connection: KafkaSettings = { brokers: settings.brokers, clientId: settings.clientId };
  let producer: Promise<EventProducer> | null = null;
  return new KafkaEventConsumer(
    (handler) =>
      kafka.subscribe(
        {
          ...connection,
          groupId: settings.consumerGroup,
          topics: settings.sources.map(topicFor),
        },
        handler,
      ),
    async (letter) => {
      producer ??= kafka.connectProducer(connection);
      await deadLetterSinkOf(await producer)(letter);
    },
    processed,
  );
}
