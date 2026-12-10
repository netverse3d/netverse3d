import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  AVATARS_DIR,
  MANIFEST_FILE,
  PRESETS_FILE,
  avatarFileName,
  sha256,
} from './avatar-presets.mjs';

const PRESET_COUNT = 24;
const plan = JSON.parse(readFileSync(PRESETS_FILE, 'utf8'));

function webpSize(bytes) {
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') {
    throw new RangeError('not a WebP file');
  }
  const chunk = bytes.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  }
  if (chunk === 'VP8 ') {
    return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  throw new RangeError(`unknown WebP chunk ${chunk}`);
}

test('bộ ảnh đại diện vẽ sẵn có đủ 24 mã cố định, không hai ảnh nào cùng phối', () => {
  const ids = plan.presets.map(({ id }) => id);
  assert.equal(ids.length, PRESET_COUNT);
  assert.equal(new Set(ids).size, PRESET_COUNT);
  for (const id of ids) assert.match(id, /^preset-\d{2}$/);
  const looks = plan.presets.map(({ hair, hoodie, headset, glasses, face }) =>
    JSON.stringify([hair, hoodie, headset, glasses, face]),
  );
  assert.equal(new Set(looks).size, PRESET_COUNT);
  for (const preset of plan.presets) {
    assert.ok(plan.colors.hair[preset.hair], `${preset.id}: thiếu màu tóc ${preset.hair}`);
    assert.ok(plan.colors.hoodie[preset.hoodie], `${preset.id}: thiếu màu áo ${preset.hoodie}`);
    assert.ok(plan.colors.backdrop[preset.backdrop], `${preset.id}: thiếu nền ${preset.backdrop}`);
  }
});

test('manifest khớp từng tệp ảnh đã xuất: đúng mã, đúng cỡ, đúng mã kiểm', () => {
  assert.ok(
    existsSync(MANIFEST_FILE),
    'chưa xuất bộ ảnh: chạy pnpm --filter @netverse/game-assets avatars',
  );
  const manifest = JSON.parse(readFileSync(MANIFEST_FILE, 'utf8'));
  assert.deepEqual(manifest.sizes, plan.outputs);
  assert.deepEqual(
    manifest.presets.map(({ id }) => id),
    plan.presets.map(({ id }) => id),
  );
  for (const { id, images } of manifest.presets) {
    for (const size of plan.outputs) {
      const entry = images[String(size)];
      assert.equal(entry.file, avatarFileName(id, size));
      const bytes = readFileSync(join(AVATARS_DIR, entry.file));
      assert.equal(entry.bytes, bytes.length, entry.file);
      assert.equal(entry.sha256, sha256(bytes), entry.file);
      assert.deepEqual(webpSize(bytes), { width: size, height: size }, entry.file);
    }
  }
});
