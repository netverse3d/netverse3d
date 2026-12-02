import { Injectable } from '@nestjs/common';
import { AppException } from '@netverse/nest-kit';
import { bankTransferPaymentId } from '@app/modules/providers/shared/bank-transfer.util';
import { PaymentErrorCode } from '../payment-error-codes';
import { PaymentAttemptRepository } from '../repositories/payment-attempt.repository';

type Attempt = NonNullable<Awaited<ReturnType<PaymentAttemptRepository['findByIdForTenant']>>>;

@Injectable()
export class ManualTransferPaymentService {
  constructor(private readonly attempts: PaymentAttemptRepository) {}

  async requireAttempt(tenantId: string, attemptId: string): Promise<Attempt> {
    const attempt = await this.attempts.findByIdForTenant(tenantId, attemptId);
    if (!attempt) throw new AppException(PaymentErrorCode.PAYMENT_ATTEMPT_NOT_FOUND);
    return attempt;
  }

  async validate(
    attempt: Attempt,
    input: { amountMinor: number; currency: string; bankReference: string },
  ): Promise<{ amountMinor: bigint; currency: string; providerPaymentId: string }> {
    if (attempt.status === 'succeeded') {
      throw new AppException(PaymentErrorCode.TRANSFER_NOT_CONFIRMABLE, {
        message: 'This payment has already been recorded as paid',
        details: { reason: 'TRANSFER_NOT_CONFIRMABLE' },
      });
    }
    const intent = attempt.payment_intents;
    const amountMinor = BigInt(input.amountMinor);
    const currency = input.currency.toUpperCase();
    if (amountMinor !== intent.total_minor || currency !== intent.currency.toUpperCase()) {
      throw new AppException(PaymentErrorCode.TRANSFER_AMOUNT_MISMATCH, {
        details: {
          reason: 'AMOUNT_MISMATCH',
          expectedMinor: intent.total_minor.toString(),
          receivedMinor: amountMinor.toString(),
          expectedCurrency: intent.currency,
        },
      });
    }
    const providerPaymentId = bankTransferPaymentId(input.bankReference);
    const holder = await this.attempts.findByProviderPaymentId(
      attempt.provider_code,
      providerPaymentId,
    );
    if (holder && holder.id !== attempt.id) {
      throw new AppException(PaymentErrorCode.BANK_REFERENCE_USED, {
        details: { reason: 'BANK_REFERENCE_USED' },
      });
    }
    return { amountMinor, currency, providerPaymentId };
  }
}
