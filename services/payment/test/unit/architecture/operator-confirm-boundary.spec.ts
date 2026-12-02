import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

it('xác nhận thủ công sử dụng nghiệp vụ payment thay vì repository của module khác', () => {
  const source = readFileSync(
    resolve(
      __dirname,
      '../../../src/modules/provider-webhooks/services/operator-confirm.service.ts',
    ),
    'utf8',
  );
  expect(source).not.toMatch(/payments\/repositories\//);
});
