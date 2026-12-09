import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRegistry } from '../../src/registry-file.mjs';
import { loadDemos } from '../support/demos.mjs';

test('ô tìm ẩn nhãn vẫn giữ nhãn cho trình đọc màn hình', async () => {
  const registry = loadRegistry();
  const { renderDemo } = await loadDemos();
  const entry = registry.components.find((item) => item.id === 'search-field');
  const hidden = { ...entry, props: { ...entry.props, caption: ['hidden', 'shown'] } };
  const markup = renderDemo(registry, hidden);
  assert.match(
    markup,
    /<label class="nv-field" data-caption="hidden"><span class="nv-field__label" id="([^"]+)">[^<]+<\/span>/,
  );
  const labelId = markup.match(/class="nv-field__label" id="([^"]+)"/)?.[1];
  assert.match(markup, new RegExp(`aria-labelledby="${labelId}"`));
  assert.doesNotMatch(renderDemo(registry, entry), /data-caption/);
});
