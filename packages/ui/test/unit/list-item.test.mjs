import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRegistry } from '../../src/registry-file.mjs';
import { loadDemos } from '../support/demos.mjs';

const registry = loadRegistry();
const entry = (id) => registry.components.find((item) => item.id === id);

test('dòng danh sách bấm được là một nút phủ cả dòng, có mũi tên báo mở tiếp', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, entry('list-item'));
  const row = (markup.match(/<li[^>]*>.*?<\/li>/gs) ?? []).find((item) =>
    item.includes('aria-haspopup="dialog"'),
  );
  assert.match(
    row ?? '',
    /^<li class="nv-shape nv-list-item" data-interactive=""><button type="button" class="nv-list-item__button" aria-haspopup="dialog"><span class="nv-avatar" data-size="sm"[^>]*>.*<\/button><\/li>$/s,
  );
  assert.equal((row?.match(/<button/g) ?? []).length, 1);
});

test('dòng có menu thao tác: cả dòng là nút mở menu, không lồng nút khác', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, entry('list-item'));
  const rows = markup.match(/<li[^>]*>.*?<\/li>/gs) ?? [];
  const menuRow = rows.find((row) => row.includes('aria-haspopup="menu"'));
  assert.ok(menuRow, 'thiếu dòng có menu trong demo');
  assert.match(
    menuRow,
    /<button type="button" class="nv-list-item__button"[^>]*aria-expanded="false"/,
  );
  assert.equal((menuRow.match(/<button/g) ?? []).length, 1);
});
