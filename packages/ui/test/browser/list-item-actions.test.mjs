import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { findChrome, launchChrome } from '../../../../scripts/browser/cdp.mjs';
import { press, serveFixture } from '../support/library-browser.mjs';

const ROW = `document.querySelector('.nv-list-item__button[aria-expanded]')`;
const ACTIONS = `[...document.querySelectorAll('.nv-list-item__actions [data-item]')]`;

const chrome = findChrome();
let fixture;

before(async () => {
  if (chrome) fixture = await serveFixture('list-item-actions');
});

after(() => fixture?.close());

test(
  'phím Enter mở rộng dòng cuối ra hàng nút thao tác trong tầm nhìn, mục sắp có bị khoá, Enter lần nữa thu lại',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    const browser = await launchChrome({ width: 1280, height: 800 });
    try {
      await browser.openPage(`${fixture.origin}/`);
      await browser.waitFor(`Boolean(${ROW})`, 30000);
      await browser.evaluate(`${ROW}.focus()`);
      await press(browser, 'Enter');
      await browser.waitFor(`${ACTIONS}.length === 3`, 5000);
      assert.equal(await browser.evaluate(`${ROW}.getAttribute('aria-expanded')`), 'true');
      const items = await browser.evaluate(
        `${ACTIONS}.map((item) => [item.dataset.item, item.disabled])`,
      );
      assert.deepEqual(items, [
        ['profile', false],
        ['find', false],
        ['chat', true],
      ]);
      const inside = await browser.evaluate(
        `(() => { const row = document.querySelector('.nv-list-item__actions').closest('.nv-list-item').getBoundingClientRect(); const group = document.querySelector('.nv-list-item__actions').getBoundingClientRect(); return group.left >= row.left && group.right <= row.right && group.bottom <= row.bottom; })()`,
      );
      assert.equal(inside, true);
      const visible = await browser.evaluate(
        `(() => { const list = document.querySelector('ul').getBoundingClientRect(); const group = document.querySelector('.nv-list-item__actions').getBoundingClientRect(); return group.bottom <= list.bottom + 1; })()`,
      );
      assert.equal(visible, true, 'hàng nút của dòng cuối phải cuộn vào tầm nhìn');
      await press(browser, 'Enter');
      await browser.waitFor(`${ACTIONS}.length === 0`, 5000);
      assert.equal(await browser.evaluate(`document.activeElement === ${ROW}`), true);
    } finally {
      await browser.close();
    }
  },
);
