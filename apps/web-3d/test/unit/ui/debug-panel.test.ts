import assert from 'node:assert/strict';
import { test } from 'node:test';
import { debugPanelEnabled } from '../../../src/ui/debug-panel.ts';

test('bản production không có ?debug thì ẩn bảng gỡ lỗi', () => {
  assert.equal(debugPanelEnabled('production', ''), false);
  assert.equal(debugPanelEnabled('production', '?shop=bien-sau&quality=low&measure=1'), false);
});

test('bản dev luôn hiện bảng gỡ lỗi', () => {
  assert.equal(debugPanelEnabled('development', ''), true);
  assert.equal(debugPanelEnabled('development', '?shop=bien-sau'), true);
});

test('URL có ?debug thì hiện bảng gỡ lỗi ở mọi bản build', () => {
  assert.equal(debugPanelEnabled('production', '?debug'), true);
  assert.equal(debugPanelEnabled('production', '?quality=low&debug=1'), true);
  assert.equal(debugPanelEnabled('production', '?debug='), true);
});

test('tham số gần giống debug không bật bảng gỡ lỗi', () => {
  assert.equal(debugPanelEnabled('production', '?debugger'), false);
  assert.equal(debugPanelEnabled('production', '?shop=debug'), false);
  assert.equal(debugPanelEnabled(undefined, ''), false);
});
