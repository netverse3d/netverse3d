import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

it('webhook tra mục tiêu thanh toán qua API của module payments', () => {
  const source = readFileSync(
    resolve(
      __dirname,
      '../../../src/modules/provider-webhooks/services/provider-webhook.service.ts',
    ),
    'utf8',
  );
  expect(source).not.toMatch(/payments\/repositories\//);
});
