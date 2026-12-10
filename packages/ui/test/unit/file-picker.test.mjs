import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRegistry } from '../../src/registry-file.mjs';
import { loadDemos } from '../support/demos.mjs';

const registry = loadRegistry();
const entry = (id) => registry.components.find((item) => item.id === id);
const withProps = (id, props) => ({ ...entry(id), props });

test('ô chọn ảnh mở hộp chọn tệp bằng một nút có biểu tượng, ô tệp gốc ẩn và chỉ nhận đúng loại', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, entry('file-picker'));
  assert.match(
    markup,
    /<input class="nv-file-picker__input" type="file" accept="image\/png,image\/jpeg,image\/webp" tabindex="-1" aria-hidden="true"\/>/,
  );
  assert.match(markup, /<button aria-describedby="[^"]+"[^>]*class="nv-shape nv-button"[^>]*><svg/);
  assert.match(markup, /<span class="nv-field__message" id="[^"]+">[^<]+<\/span>/);
  assert.doesNotMatch(markup, /data-state/);
});

test('ô chọn ảnh báo lỗi bằng trạng thái error trên khối', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, withProps('file-picker', { state: ['error'] }));
  assert.match(markup, /<div class="nv-file-picker" data-state="error">/);
});

test('ảnh đại diện có ba cỡ, cỡ vừa là mặc định nên không ghi thuộc tính', async () => {
  const { renderDemo } = await loadDemos();
  assert.doesNotMatch(renderDemo(registry, entry('avatar')), /data-size/);
  for (const size of ['sm', 'lg']) {
    const markup = renderDemo(registry, withProps('avatar', { size: [size] }));
    assert.match(markup, new RegExp(`class="nv-avatar" data-size="${size}"`));
  }
});
