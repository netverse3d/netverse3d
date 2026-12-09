import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { findChrome, launchChrome, sleep } from '../../../../scripts/browser/cdp.mjs';
import { press, serveFixture } from '../support/library-browser.mjs';

const MENU_ROW = `document.querySelector('.nv-list-item [aria-haspopup="menu"]')`;
const OPEN_ITEMS = `[...document.querySelectorAll('.nv-menu[data-state="open"] .nv-menu__item')]`;

const chrome = findChrome();
let fixture;

before(async () => {
  if (chrome) fixture = await serveFixture('list-item-menu');
});

after(() => fixture?.close());

test(
  'dòng có menu mở bằng phím Enter, mục sắp có bị khoá, Esc đóng và trả tiêu điểm về dòng',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    const browser = await launchChrome({ width: 1280, height: 800 });
    try {
      await browser.openPage(`${fixture.origin}/`);
      await browser.waitFor(`Boolean(${MENU_ROW})`, 30000);
      await browser.evaluate(
        `${MENU_ROW}.scrollIntoView({ block: 'center' }); ${MENU_ROW}.focus()`,
      );
      await press(browser, 'Enter');
      await browser.waitFor(`${OPEN_ITEMS}.length === 3`, 5000);
      const items = await browser.evaluate(
        `${OPEN_ITEMS}.map((item) => [item.dataset.item, item.hasAttribute('data-disabled')])`,
      );
      assert.deepEqual(items, [
        ['profile', false],
        ['find', false],
        ['chat', true],
      ]);
      await press(browser, 'Escape');
      await sleep(200);
      assert.equal(await browser.evaluate(`${OPEN_ITEMS}.length`), 0);
      await browser.waitFor(`document.activeElement === ${MENU_ROW}`, 3000);
    } finally {
      await browser.close();
    }
  },
);
