import { Injectable } from '@nestjs/common';
import { InputJson, payment_intent_status, refunds } from '@app/infrastructure/prisma/prisma.types';
import { AppException } from '@netverse/nest-kit';
import { PaymentErrorCode } from '@app/modules/payments/payment-error-codes';
import { PrismaDb } from '@app/infrastructure/prisma/transaction-runner';
import { AuditService } from '@netverse/nest-kit';
import { PaymentEventWriter } from '@app/modules/outbox/services/payment-event-writer.service';
import {
  PaymentRefundService,
  RefundablePayment,
} from '@app/modules/payments/services/payment-refund.service';
import { ProviderRefundState } from '@app/modules/providers/contracts/payment-provider.contract';
import { RefundRepository } from '../repositories/refund.repository';
import { decideRefundTransition } from '../state/refund-state-machine';

type IntentRow = RefundablePayment;

export interface RefundStateInput {
  refundId: string;
  state: ProviderRefundState;
  source: 'create' | 'reconciliation';
  providerCode: string;
}

export type RefundOutcome =
  | {
      kind: 'applied';
      refund: refunds;
      intentStatus: payment_intent_status;
      outboxEventIds: bigint[];
    }
  | { kind: 'ignored'; reason: string; refund: refunds };

@Injectable()
export class RefundProcessorService {
  constructor(
    private readonly refundRepository: RefundRepository,
    private readonly payments: PaymentRefundService,
    private readonly outboxWriter: PaymentEventWriter,
    private readonly auditService: AuditService,
  ) {}

  async apply(tx: PrismaDb, input: RefundStateInput): Promise<RefundOutcome> {
    const initial = await this.refundRepository.findById(input.refundId, tx);
    if (!initial) throw new AppException(PaymentErrorCode.REFUND_NOT_FOUND);
    await this.payments.lockForRefund(initial.payment_intent_id, tx);
    await this.refundRepository.lockForUpdate(initial.id, tx);
    const refund = (await this.refundRepository.findById(initial.id, tx))!;
    const intent = (await this.payments.findForRefund(refund.payment_intent_id, tx))!;

    const decision = decideRefundTransition(refund.status, input.state.status);
    if (decision !== 'apply') {
      return {
        kind: 'ignored',
        reason: decision === 'noop' ? 'NO_STATE_CHANGE' : 'STALE_REFUND_TRANSITION',
        refund,
      };
    }

    const now = new Date();
    const updated = await this.refundRepository.update(
      refund.id,
      {
        status: input.state.status,
        provider_refund_id: refund.provider_refund_id ?? input.state.providerRefundId ?? null,
        response_payload: input.state.payload as InputJson,
        completed_at: input.state.status === 'succeeded' ? now : undefined,
        failed_at: input.state.status === 'failed' ? now : undefined,
        failure_reason:
          input.state.status === 'failed'
            ? (input.state.failureReason ?? 'Provider rejected refund')
            : undefined,
      },
      tx,
    );

    const outboxEventIds: bigint[] = [];
    let intentStatus = intent.status;
    if (input.state.status === 'processing' || input.state.status === 'failed') {
      const eventType =
        input.state.status === 'processing' ? 'payment.refund.processing' : 'payment.refund.failed';
      outboxEventIds.push(
        await this.enqueue(tx, 'refund', updated.id, eventType, intent, updated, intent.status),
      );
    }

    if (input.state.status === 'succeeded') {
      const refundedTotal = await this.refundRepository.sumSucceeded(intent.id, tx);
      const {
        target,
        decision: intentDecision,
        payment: updatedIntent,
      } = await this.payments.applyRefundTotal(intent, refundedTotal, tx);
      if (intentDecision === 'apply') {
        intentStatus = updatedIntent.status;
        outboxEventIds.push(
          await this.enqueue(
            tx,
            'payment_intent',
            intent.id,
            `payment.${target}`,
            updatedIntent,
            updated,
            target,
            refundedTotal,
          ),
        );
      } else if (intentDecision === 'noop' && target === 'partially_refunded') {
        outboxEventIds.push(
          await this.enqueue(
            tx,
            'payment_intent',
            intent.id,
            'payment.partially_refunded',
            intent,
            updated,
            target,
            refundedTotal,
          ),
        );
      } else if (intentDecision === 'reject') {
        await this.auditService.record(
          {
            action: 'payment.refund.intent_transition_rejected',
            resourceType: 'refund',
            resourceId: updated.id,
            outcome: 'SUCCESS',
            tenantId: intent.tenant_id,
            actorSubject: input.providerCode,
            metadata: {
              actorType: 'provider',
              intentStatus: intent.status,
              target,
              refundedTotalMinor: refundedTotal.toString(),
              source: input.source,
            },
          },
          tx,
        );
      }
    }

    return { kind: 'applied', refund: updated, intentStatus, outboxEventIds };
  }

  private async enqueue(
    tx: PrismaDb,
    aggregateType: 'refund' | 'payment_intent',
    aggregateId: string,
    eventType: string,
    intent: IntentRow,
    refund: refunds,
    intentStatus: payment_intent_status,
    refundedTotal?: bigint,
  ) {
    const event = await this.outboxWriter.record(
      {
        aggregateType: aggregateType,
        aggregateId: aggregateId,
        eventType: eventType,
        payload: {
          paymentIntentId: intent.id,
          publicId: intent.public_id,
          status: intentStatus,
          merchantReference: intent.merchant_reference,
          targetType: intent.target_type,
          targetRef: intent.target_ref,
          currency: intent.currency,
          totalMinor: intent.total_minor.toString(),
          refundId: refund.id,
          refundPublicId: refund.public_id,
          refundStatus: refund.status,
          refundAmountMinor: refund.amount_minor.toString(),
          refundedTotalMinor: refundedTotal?.toString() ?? null,
        } as InputJson,
        tenantId: intent.tenant_id,
        paymentIntentId: intent.id,
      },
      tx,
    );
    return event.id;
  }
}
