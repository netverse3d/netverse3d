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

test('dòng có thao tác mở rộng ngay trong dòng, nút thao tác nằm ngoài nút của dòng', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, entry('list-item'));
  const rows = markup.match(/<li[^>]*>.*?<\/li>/gs) ?? [];
  const expandedRow = rows.find((row) => row.includes('data-expanded'));
  assert.ok(expandedRow, 'thiếu dòng có thao tác trong demo');
  assert.match(
    expandedRow,
    /<button type="button" class="nv-list-item__button" aria-expanded="true" aria-controls="([^"]+)">.*?<\/button><div id="\1" role="group"/s,
  );
  const items = [...expandedRow.matchAll(/<button[^>]*data-item="([^"]+)"[^>]*>/g)].map(
    ([tag, id]) => [id, tag.includes(' disabled')],
  );
  assert.deepEqual(items, [
    ['profile', false],
    ['find', false],
    ['chat', true],
  ]);
});
