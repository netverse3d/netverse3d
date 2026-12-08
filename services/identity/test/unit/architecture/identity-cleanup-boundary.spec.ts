import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

it('job dọn identity uỷ quyền nghiệp vụ cho service', () => {
  const source = readFileSync(
    resolve(__dirname, '../../../src/modules/identity/jobs/identity-cleanup.job.ts'),
    'utf8',
  );
  expect(source).not.toMatch(/\b(?:OtpRepository|SessionRepository)\b/);
});
