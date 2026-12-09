import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avatarFileProblem, chosenPresetId } from '../../../src/ui/avatar-choice.ts';

const presets = [
  { id: 'preset-01', mediaId: 'a' },
  { id: 'preset-02', mediaId: 'b' },
];

test('ảnh tải lên phải là PNG, JPEG hoặc WebP', () => {
  assert.equal(avatarFileProblem({ type: 'image/gif', size: 10 }), 'MEDIA.TYPE_NOT_ALLOWED');
  assert.equal(avatarFileProblem({ type: '', size: 10 }), 'MEDIA.TYPE_NOT_ALLOWED');
  for (const type of ['image/png', 'image/jpeg', 'image/webp'])
    assert.equal(avatarFileProblem({ type, size: 10 }), null);
});

test('ảnh tải lên lớn hơn 2 MB bị chặn ngay trên trình duyệt', () => {
  assert.equal(avatarFileProblem({ type: 'image/png', size: 2 * 1024 * 1024 }), null);
  assert.equal(
    avatarFileProblem({ type: 'image/png', size: 2 * 1024 * 1024 + 1 }),
    'MEDIA.SIZE_EXCEEDED',
  );
});

test('lưới ảnh vẽ sẵn chỉ đánh dấu khi ảnh đang dùng là một ảnh vẽ sẵn', () => {
  assert.equal(chosenPresetId({ source: 'PRESET', mediaId: 'b' }, presets), 'preset-02');
  assert.equal(chosenPresetId({ source: 'UPLOAD', mediaId: 'b' }, presets), '');
  assert.equal(chosenPresetId({ source: 'PRESET', mediaId: 'z' }, presets), '');
  assert.equal(chosenPresetId(undefined, presets), '');
});
