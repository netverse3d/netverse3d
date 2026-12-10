import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRegistry } from '../../src/registry-file.mjs';
import { loadDemos } from '../support/demos.mjs';

const registry = loadRegistry();
const entry = (id) => registry.components.find((item) => item.id === id);

test('thẻ người chơi là dải danh tính: ảnh đại diện, tên lớn, dòng thông tin và hàng hành động, không chứa chân dung', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, entry('player-card'));
  assert.match(markup, /class="nv-player-name"[^>]*data-size="lg"/);
  assert.match(markup, /nv-avatar/);
  assert.match(markup, /<ul class="nv-player-card__facts"><li><svg[^>]*>.*?<\/svg>[^<]+<\/li>/);
  assert.match(markup, /class="nv-player-card__actions"/);
  assert.doesNotMatch(markup, /nv-player-card__stage|<img/);
});

test('nút thao tác trên thẻ người chơi có biểu tượng đứng trước chữ', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, entry('player-card'));
  const actions = /class="nv-player-card__actions">(.*?)<\/div>/s.exec(markup)?.[1] ?? '';
  const buttons =
    actions.match(/<button[^>]*class="nv-shape nv-button"[^>]*>.*?<\/button>/gs) ?? [];
  assert.equal(buttons.length, 2);
  for (const button of buttons)
    assert.match(
      button,
      /^<button[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg>[^<]+<\/button>$/s,
    );
});

test('sân khấu nhân vật đứng trên bệ, xoay được bằng thanh trượt góc, có nút dừng và nút về góc đầu', async () => {
  const { renderDemo } = await loadDemos();
  const stage = entry('character-stage');
  assert.ok(stage, 'thiếu mục character-stage trong registry');
  assert.deepEqual(stage.props.size, ['md', 'lg']);
  const markup = renderDemo(registry, stage);
  assert.match(markup, /<figure class="nv-character-stage"/);
  assert.match(markup, /class="nv-character-stage__pedestal"/);
  assert.match(
    markup,
    /role="slider"[^>]*aria-valuemin="0"[^>]*aria-valuemax="359"[^>]*aria-valuenow="0"[^>]*aria-valuetext="0°"/,
  );
  assert.match(markup, /class="nv-character-stage__controls"/);
  assert.equal((markup.match(/class="nv-shape nv-icon-button"/g) ?? []).length >= 2, true);
  assert.match(markup, /<p class="nv-character-stage__hint">[^<]+<\/p>/);
});

test('sân khấu nhân vật chỉ có ảnh tĩnh thì không có điều khiển xoay', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, entry('character-stage'));
  assert.match(markup, /class="nv-shape nv-character-stage__frame"[^>]*><img[^>]*alt="[^"]+"/);
});

test('sân khấu nhân vật chưa có ảnh vẫn giữ khung trống và báo bằng chữ, không vỡ khung', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, entry('character-stage'));
  assert.match(
    markup,
    /nv-character-stage__frame"[^>]*data-empty=""[^>]*>.*?<p class="nv-character-stage__empty">[^<]+<\/p>/s,
  );
});

test('trạng thái trống đổi được màu biểu tượng để báo điều cần chú ý', async () => {
  const { renderDemo } = await loadDemos();
  assert.deepEqual(entry('empty-state').props.tone, ['cyan', 'magenta', 'warning', 'danger']);
  const markup = renderDemo(registry, { ...entry('empty-state'), demo: 'empty-state' });
  assert.match(markup, /nv-empty__icon"[^>]*data-tone="cyan"/);
});
