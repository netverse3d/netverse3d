import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matteFromBackdrops } from '../../../src/scene/avatar-matte.ts';

const pixel = (...values: number[]) => new Uint8ClampedArray(values);

test('điểm ảnh nền đổi hẳn từ đen sang trắng thì ra trong suốt', () => {
  assert.deepEqual(
    [...matteFromBackdrops(pixel(0, 0, 0, 255), pixel(255, 255, 255, 255))],
    [0, 0, 0, 0],
  );
});

test('điểm ảnh nhân vật giống nhau trên hai nền thì giữ nguyên màu, đặc hoàn toàn', () => {
  assert.deepEqual(
    [...matteFromBackdrops(pixel(180, 120, 90, 255), pixel(180, 120, 90, 255))],
    [180, 120, 90, 255],
  );
});

test('mép mờ một nửa lấy lại màu gốc và độ trong suốt một nửa', () => {
  const [red, green, blue, alpha] = matteFromBackdrops(
    pixel(100, 50, 25, 255),
    pixel(228, 178, 153, 255),
  );
  assert.ok(Math.abs(alpha! - 127) <= 1, `alpha ${alpha}`);
  assert.ok(Math.abs(red! - 200) <= 2 && Math.abs(green! - 100) <= 2 && Math.abs(blue! - 50) <= 2);
});

test('hai ảnh khác cỡ thì báo lỗi', () => {
  assert.throws(
    () => matteFromBackdrops(pixel(0, 0, 0, 255), pixel(0, 0, 0, 255, 0, 0, 0, 255)),
    RangeError,
  );
});
