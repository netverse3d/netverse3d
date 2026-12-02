import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

it.each([
  'provider-webhooks/services/provider-event-processor.service.ts',
  'refunds/services/refund-processor.service.ts',
])('module %s ghi sự kiện qua API outbox', (file) => {
  const source = readFileSync(resolve(__dirname, '../../../src/modules', file), 'utf8');
  expect(source).not.toMatch(/outbox\/repositories\//);
});
