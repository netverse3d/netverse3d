import { PaymentAttemptRepository } from '@app/modules/payments/repositories/payment-attempt.repository';
import { PaymentIntentRepository } from '@app/modules/payments/repositories/payment-intent.repository';
import { WebhookPaymentResolver } from '@app/modules/payments/services/webhook-payment-resolver.service';

function setup() {
  const attempts = {
    findByProviderPaymentId: jest.fn().mockResolvedValue(null),
    findByProviderOrderId: jest.fn().mockResolvedValue(null),
  };
  const intents = {
    findById: jest.fn().mockResolvedValue({ id: 'intent-1' }),
    findAnyByPublicId: jest.fn().mockResolvedValue(null),
  };
  const resolver = new WebhookPaymentResolver(
    intents as unknown as PaymentIntentRepository,
    attempts as unknown as PaymentAttemptRepository,
  );
  return { resolver, attempts, intents };
}

it('ưu tiên mã giao dịch provider khi mã đơn trỏ tới giao dịch khác', async () => {
  const { resolver, attempts, intents } = setup();
  const attempt = { id: 'attempt-1', payment_intents: { id: 'intent-1' } };
  attempts.findByProviderPaymentId.mockResolvedValue(attempt);
  attempts.findByProviderOrderId.mockResolvedValue({ id: 'attempt-other' });
  const target = await resolver.resolve('provider', {
    providerPaymentId: 'provider-id',
    merchantReference: 'different-order',
    paymentIntentPublicId: 'different-intent',
  });
  expect(target.attempt).toBe(attempt);
  expect(target.intent).toEqual({ id: 'intent-1' });
  expect(attempts.findByProviderOrderId).not.toHaveBeenCalled();
  expect(intents.findAnyByPublicId).not.toHaveBeenCalled();
});

it('thử mã đơn theo thứ tự và chỉ thử mỗi mã một lần', async () => {
  const { resolver, attempts } = setup();
  const attempt = { id: 'attempt-2', payment_intents: { id: 'intent-1' } };
  attempts.findByProviderOrderId.mockResolvedValueOnce(null).mockResolvedValueOnce(attempt);
  const target = await resolver.resolve('provider', {
    merchantReference: 'first',
    merchantReferenceCandidates: ['first', 'second', 'second', 'third'],
  });
  expect(target.attempt).toBe(attempt);
  expect(attempts.findByProviderOrderId.mock.calls).toEqual([
    ['provider', 'first'],
    ['provider', 'second'],
  ]);
});
