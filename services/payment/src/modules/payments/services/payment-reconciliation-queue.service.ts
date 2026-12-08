import { Injectable } from '@nestjs/common';
import { AppConfig } from '@app/config/app-config';
import { PaymentAttemptRepository } from '../repositories/payment-attempt.repository';

@Injectable()
export class PaymentReconciliationQueue {
  constructor(
    private readonly attempts: PaymentAttemptRepository,
    private readonly config: AppConfig,
  ) {}

  claimDue(providerCodes: string[], limit: number) {
    return this.attempts.claimForReconciliation({
      providerCodes,
      limit,
      minAgeSeconds: this.config.payment.reconcileMinAgeSeconds,
      spacingSeconds: this.config.payment.reconcileSpacingSeconds,
      maxAgeSeconds: this.config.payment.reconcileMaxAgeHours * 3600,
    });
  }

  claimRefresh(attemptId: string) {
    return this.attempts.claimForRefresh(attemptId, this.config.payment.refreshMinIntervalSeconds);
  }

  claimExpired(providerCodes: string[], limit: number) {
    return this.attempts.claimExpired({
      providerCodes,
      graceMinutes: this.config.payment.expiryGraceMinutes,
      spacingSeconds: this.config.payment.reconcileSpacingSeconds,
      limit,
    });
  }
}
