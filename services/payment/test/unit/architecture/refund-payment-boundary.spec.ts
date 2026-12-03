import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

it.each(['refund.service.ts', 'refund-processor.service.ts'])(
  'hoàn tiền %s sử dụng API của module payments',
  (file) => {
    const source = readFileSync(
      resolve(__dirname, '../../../src/modules/refunds/services', file),
      'utf8',
    );
    expect(source).not.toMatch(/payments\/repositories\//);
  },
);
