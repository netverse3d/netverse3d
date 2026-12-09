import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRegistry } from '../../src/registry-file.mjs';
import { loadDemos } from '../support/demos.mjs';

const registry = loadRegistry();
const entry = (id) => registry.components.find((item) => item.id === id);

test('dòng danh sách bấm được là một nút phủ cả dòng, có mũi tên báo mở tiếp', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, entry('list-item'));
  assert.match(
    markup,
    /<li class="nv-shape nv-list-item" data-interactive=""><button type="button" class="nv-list-item__button" aria-haspopup="dialog"><span class="nv-avatar" data-size="sm"[^>]*>.*<\/button><\/li>/s,
  );
  assert.equal((markup.match(/<button/g) ?? []).length, 1);
});
