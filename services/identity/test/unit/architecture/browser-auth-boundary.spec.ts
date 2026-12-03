import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('ranh giới xác thực browser', () => {
  it('controller không tự ký hoặc xác minh bằng chứng phiên', () => {
    const source = readFileSync(
      resolve(__dirname, '../../../src/modules/identity/controllers/browser-auth.controller.ts'),
      'utf8',
    );
    expect(source).not.toMatch(/\b(createHmac|timingSafeEqual)\b/);
  });

  it('service token không truy cập trực tiếp bảng hoặc SQL', () => {
    const source = readFileSync(
      resolve(__dirname, '../../../src/modules/identity/services/token.service.ts'),
      'utf8',
    );
    expect(source).not.toMatch(
      /\btransaction\.(?:\$queryRaw|\$executeRaw|principal|session|browserSessionBinding)\b/,
    );
  });
});
