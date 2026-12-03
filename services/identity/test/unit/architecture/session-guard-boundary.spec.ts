import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

it('guard kiểm trạng thái phiên qua service thay vì repository', () => {
  const source = readFileSync(
    resolve(__dirname, '../../../src/modules/identity/guards/session-state.guard.ts'),
    'utf8',
  );
  expect(source).not.toMatch(/repositories\//);
});
