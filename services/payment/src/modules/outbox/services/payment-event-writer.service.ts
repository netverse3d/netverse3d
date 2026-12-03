import { Injectable } from '@nestjs/common';
import { InputJson } from '@app/infrastructure/prisma/prisma.types';
import { PrismaDb } from '@app/infrastructure/prisma/transaction-runner';
import { PaymentOutboxRepository } from '../repositories/payment-outbox.repository';

export interface PaymentEvent {
  aggregateType: 'refund' | 'payment_intent';
  aggregateId: string;
  eventType: string;
  payload: InputJson;
  tenantId: string;
  paymentIntentId: string;
}

@Injectable()
export class PaymentEventWriter {
  constructor(private readonly repository: PaymentOutboxRepository) {}

  async record(event: PaymentEvent, transaction: PrismaDb): Promise<{ id: bigint }> {
    const result = await this.repository.create(
      {
        aggregate_type: event.aggregateType,
        aggregate_id: event.aggregateId,
        event_type: event.eventType,
        payload_json: event.payload,
        tenants: { connect: { id: event.tenantId } },
        payment_intents: { connect: { id: event.paymentIntentId } },
      },
      transaction,
    );
    return { id: result.id };
  }
}
