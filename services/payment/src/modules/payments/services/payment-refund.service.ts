import { Injectable } from '@nestjs/common';
import { PrismaDb } from '@app/infrastructure/prisma/transaction-runner';
import { payment_intent_status } from '@app/infrastructure/prisma/prisma.types';
import { PaymentIntentRepository } from '../repositories/payment-intent.repository';
import { decideIntentTransition } from '../state/payment-state-machine';

export type RefundablePayment = NonNullable<
  Awaited<ReturnType<PaymentIntentRepository['findById']>>
>;

@Injectable()
export class PaymentRefundService {
  constructor(private readonly intents: PaymentIntentRepository) {}

  async findForTenant(tenantId: string, publicId: string): Promise<{ id: string } | null> {
    const intent = await this.intents.findByPublicId(tenantId, publicId);
    return intent ? { id: intent.id } : null;
  }

  lockForRefund(id: string, transaction: PrismaDb): Promise<void> {
    return this.intents.lockForUpdate(id, transaction);
  }

  findForRefund(id: string, transaction: PrismaDb) {
    return this.intents.findById(id, transaction);
  }

  async applyRefundTotal(intent: RefundablePayment, refundedTotal: bigint, transaction: PrismaDb) {
    const target: payment_intent_status =
      refundedTotal >= intent.total_minor ? 'refunded' : 'partially_refunded';
    const decision = decideIntentTransition(intent.status, target);
    const payment =
      decision === 'apply'
        ? await this.intents.update(intent.id, { status: target }, transaction)
        : intent;
    return { target, decision, payment };
  }
}
