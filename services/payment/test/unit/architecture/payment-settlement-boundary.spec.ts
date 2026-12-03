import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

it('xử lý trạng thái thanh toán thuộc module payments', () => {
  const modules = resolve(__dirname, '../../../src/modules');
  expect(
    existsSync(resolve(modules, 'payments/services/provider-event-processor.service.ts')),
  ).toBe(true);
  expect(
    readFileSync(
      resolve(modules, 'provider-webhooks/services/provider-event-recorder.service.ts'),
      'utf8',
    ),
  ).toContain('@app/modules/payments/services/provider-event-processor.service');
});
