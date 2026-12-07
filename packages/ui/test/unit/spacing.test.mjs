import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readTokenRules } from '../../src/token-files.mjs';
import { resolveToken, tokenDefaults } from '../../src/tokens.mjs';

const css = readFileSync(new URL('../../components/components.css', import.meta.url), 'utf8');
const defaults = tokenDefaults(readTokenRules());
const SPACED_BLOCKS = /\.nv-(panel|dialog|modal|table)(__|(?![\w-]))/;
const SPACING_PROPERTY = /^(gap|row-gap|column-gap|padding(-[\w-]+)?|--nv-[\w-]+)$/;
const RULE = /([^{}]+)\{([^{}]*)\}/g;
const DECLARATION = /([\w-]+)\s*:\s*([^;]+);/g;

function primitiveSpacing(source) {
  const found = [];
  for (const [, selector, body] of source.matchAll(RULE)) {
    if (!SPACED_BLOCKS.test(selector)) continue;
    for (const [, property, value] of body.matchAll(DECLARATION)) {
      if (SPACING_PROPERTY.test(property) && value.includes('--ui-space-'))
        found.push(`${selector.trim()} ${property}`);
    }
  }
  return found;
}

test('token khoảng cách ngữ nghĩa đúng bảng chuẩn của hộp thoại, panel, bảng và hàng nút', () => {
  assert.deepEqual(
    Object.fromEntries(
      ['gap-inline', 'gap-actions', 'gap-stack', 'gap-section', 'pad-surface'].map((name) => [
        name,
        resolveToken(`--ui-${name}`, defaults),
      ]),
    ),
    {
      'gap-inline': '8px',
      'gap-actions': '12px',
      'gap-stack': '12px',
      'gap-section': '24px',
      'pad-surface': '24px',
    },
  );
});

test('bộ quét bắt được khi Dialog, Panel, Table hay hàng nút dùng thẳng bậc --ui-space-*', () => {
  assert.deepEqual(
    primitiveSpacing(
      '.nv-dialog__actions { gap: var(--ui-space-3); }\n.nv-table { --nv-cell-y: var(--ui-space-1); }\n.nv-button { padding: var(--ui-space-4); }',
    ),
    ['.nv-dialog__actions gap', '.nv-table --nv-cell-y'],
  );
});

test('CSS của Dialog, Panel, Table và hàng nút không dùng thẳng bậc --ui-space-* cho gap hoặc padding', () => {
  assert.deepEqual(primitiveSpacing(css), []);
});
