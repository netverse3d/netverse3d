import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRegistry } from '../../src/registry-file.mjs';
import { loadDemos } from '../support/demos.mjs';

const registry = loadRegistry();
const entry = (id) => registry.components.find((item) => item.id === id);

test('thẻ người chơi có sân khấu chân dung, ảnh đại diện, tên lớn, dòng thông tin và hàng hành động', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, entry('player-card'));
  assert.match(markup, /class="nv-shape nv-player-card__stage"[^>]*><img[^>]*alt="[^"]+"/);
  assert.match(markup, /class="nv-player-name"[^>]*data-size="lg"/);
  assert.match(markup, /nv-avatar/);
  assert.match(markup, /<ul class="nv-player-card__facts"><li><svg[^>]*>.*?<\/svg>[^<]+<\/li>/);
  assert.match(markup, /class="nv-player-card__actions"/);
});

test('thẻ người chơi không có chân dung vẫn giữ sân khấu trống, không vỡ khung', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, entry('player-card'));
  assert.match(markup, /class="nv-shape nv-player-card__stage"[^>]*data-empty=""/);
});

test('trạng thái trống đổi được màu biểu tượng để báo điều cần chú ý', async () => {
  const { renderDemo } = await loadDemos();
  assert.deepEqual(entry('empty-state').props.tone, ['cyan', 'magenta', 'warning', 'danger']);
  const markup = renderDemo(registry, { ...entry('empty-state'), demo: 'empty-state' });
  assert.match(markup, /nv-empty__icon"[^>]*data-tone="cyan"/);
});
