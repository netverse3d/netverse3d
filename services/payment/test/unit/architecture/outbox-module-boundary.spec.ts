import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

it('dịch vụ outbox không phụ thuộc repository nội bộ của webhook tenant', () => {
  const source = readFileSync(
    resolve(__dirname, '../../../src/modules/outbox/services/outbox-delivery.service.ts'),
    'utf8',
  );
  expect(source).not.toMatch(/tenant-webhooks\/repositories\//);
});
