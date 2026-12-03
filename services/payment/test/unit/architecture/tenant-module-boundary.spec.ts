import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

it('dịch vụ API key không phụ thuộc repository nội bộ của tenant', () => {
  const source = readFileSync(
    resolve(__dirname, '../../../src/modules/tenant-api-keys/services/tenant-api-key.service.ts'),
    'utf8',
  );
  expect(source).not.toMatch(/tenants\/repositories\//);
});
