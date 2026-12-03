import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

it('job dọn media uỷ quyền nghiệp vụ cho service', () => {
  const source = readFileSync(
    resolve(__dirname, '../../../src/modules/media/jobs/media-reapers.ts'),
    'utf8',
  );
  expect(source).not.toMatch(/\b(MediaRepository|StorageService)\b/);
});
