import assert from 'node:assert/strict';
import { test } from 'node:test';
import { foldText } from '../../../src/ui/fold-text.ts';

test('gấp chữ bỏ dấu và đ', () => {
  assert.equal(foldText('Đỗ Hoàng'), 'do hoang');
});
