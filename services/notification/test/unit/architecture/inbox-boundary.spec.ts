import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('ranh giới inbox', () => {
  it('kênh gửi không phụ thuộc repository nội bộ của inbox', () => {
    const source = readFileSync(
      resolve(__dirname, '../../../src/modules/channels/adapters/in-app-channel-sender.ts'),
      'utf8',
    );
    expect(source).not.toMatch(/inbox\/repositories\//);
  });
});
