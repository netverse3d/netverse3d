import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

it('đối soát lấy lượt xử lý qua API của module payments', () => {
  const source = readFileSync(
    resolve(__dirname, '../../../src/modules/reconciliation/services/reconciliation.service.ts'),
    'utf8',
  );
  expect(source).not.toMatch(/payments\/repositories\//);
});
