import { Injectable } from '@nestjs/common';
import { PaymentAttemptRepository } from '../repositories/payment-attempt.repository';
import { PaymentIntentRepository } from '../repositories/payment-intent.repository';

export interface WebhookPaymentReferences {
  providerPaymentId?: string | null;
  merchantReference?: string | null;
  merchantReferenceCandidates?: readonly string[];
  paymentIntentPublicId?: string | null;
}

@Injectable()
export class WebhookPaymentResolver {
  constructor(
    private readonly intents: PaymentIntentRepository,
    private readonly attempts: PaymentAttemptRepository,
  ) {}

  async resolve(providerCode: string, refs: WebhookPaymentReferences) {
    let attempt: Awaited<ReturnType<PaymentAttemptRepository['findByProviderPaymentId']>> = null;
    if (refs.providerPaymentId) {
      attempt = await this.attempts.findByProviderPaymentId(providerCode, refs.providerPaymentId);
    }
    const orderRefs = [refs.merchantReference, ...(refs.merchantReferenceCandidates ?? [])].filter(
      (value, index, all): value is string => !!value && all.indexOf(value) === index,
    );
    for (const orderRef of orderRefs) {
      if (attempt) break;
      attempt = await this.attempts.findByProviderOrderId(providerCode, orderRef);
    }
    const intent = attempt?.payment_intents
      ? await this.intents.findById(attempt.payment_intents.id)
      : refs.paymentIntentPublicId
        ? await this.intents.findAnyByPublicId(refs.paymentIntentPublicId)
        : null;
    return { attempt, intent };
  }
}
