import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadRegistry } from '../../src/registry-file.mjs';
import { loadDemos } from '../support/demos.mjs';

const registry = loadRegistry();
const css = readFileSync(new URL('../../components/components.css', import.meta.url), 'utf8');
const panel = registry.components.find((entry) => entry.id === 'panel');

test('tiêu đề panel có dòng phụ nhỏ ngay bên dưới, cùng một khối với tiêu đề', async () => {
  const { renderDemo } = await loadDemos();
  const markup = renderDemo(registry, panel);
  assert.match(
    markup,
    /<div class="nv-panel__heading"><h3 class="nv-panel__title">[^<]+<\/h3><p class="nv-panel__subtitle">[^<]+<\/p><\/div>/,
  );
});

test('tiêu đề không còn ký hiệu »» trang trí', () => {
  assert.doesNotMatch(css, /»/);
  assert.equal(
    registry.components.some((entry) => entry.id === 'chevrons'),
    false,
  );
});
