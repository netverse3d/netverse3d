import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRegistry } from '../../src/registry-file.mjs';
import { loadDemos } from '../support/demos.mjs';

const registry = loadRegistry();
const entry = (id) => registry.components.find((item) => item.id === id);

test('ảnh dùng chung bắt đầu ở trạng thái đang tải để khung hiện vệt sáng chờ', async () => {
  const { renderDemo } = await loadDemos();
  assert.match(
    renderDemo(registry, entry('media-image')),
    /<img[^>]*class="nv-media"[^>]*data-media="loading"/,
  );
});

test('ảnh đại diện đang chờ đường dẫn thì giữ khung, báo bận, không hiện chữ viết tắt', async () => {
  const { renderDemo } = await loadDemos();
  assert.match(
    renderDemo(registry, entry('avatar')),
    /<span class="nv-avatar" role="img" aria-label="[^"]+" aria-busy="true" data-media="loading"><\/span>/,
  );
});
