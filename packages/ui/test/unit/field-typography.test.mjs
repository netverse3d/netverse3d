import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readTokenRules } from '../../src/token-files.mjs';
import { resolveToken, tokenDefaults } from '../../src/tokens.mjs';

const css = readFileSync(new URL('../../components/components.css', import.meta.url), 'utf8');
const defaults = tokenDefaults(readTokenRules());
const RULE = /([^{}]+)\{([^{}]*)\}/g;
const DECLARATION = /([\w-]+)\s*:\s*([^;]+);/g;
const EDITABLE = [
  '.nv-input input',
  '.nv-input textarea',
  '.nv-select__trigger',
  '.nv-stepper__input',
];

function values(selector, property) {
  const found = [];
  for (const [, rawSelector, body] of css.matchAll(RULE)) {
    if (rawSelector.trim() !== selector) continue;
    for (const [, name, value] of body.matchAll(DECLARATION))
      if (name === property) found.push(value.trim());
  }
  return found;
}

function declarations(selector) {
  const found = {};
  for (const [, rawSelector, body] of css.matchAll(RULE)) {
    if (rawSelector.trim() !== selector) continue;
    for (const [, property, value] of body.matchAll(DECLARATION)) found[property] = value.trim();
  }
  return found;
}

function resolved(value) {
  const token = /^var\((--[\w-]+)\)$/.exec(value ?? '');
  return token ? resolveToken(token[1], defaults) : value;
}

test('mọi ô nhập có chữ 16px để Safari trên iPhone không tự phóng to khi chạm vào', () => {
  assert.deepEqual(
    Object.fromEntries(
      EDITABLE.map((selector) => [selector, resolved(declarations(selector)['font-size'])]),
    ),
    Object.fromEntries(EDITABLE.map((selector) => [selector, '16px'])),
  );
});

test('khung ô nhập cao ít nhất 44px theo vùng chạm K4', () => {
  const heights = values('.nv-input', 'min-height').map((value) => Number.parseFloat(value));
  assert.ok(heights.length > 0);
  assert.deepEqual(
    heights.filter((height) => height < 44),
    [],
  );
});

test('nhãn và dòng gợi ý của ô nhập 13px, nhãn viết thường', () => {
  const label = declarations('.nv-field__label');
  assert.equal(resolved(label['font-size']), '13px');
  assert.equal(label['text-transform'], undefined);
  assert.equal(resolved(declarations('.nv-field__message')['font-size']), '13px');
});
