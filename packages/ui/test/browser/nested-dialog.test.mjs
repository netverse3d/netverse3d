import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { findChrome, launchChrome, sleep } from '../../../../scripts/browser/cdp.mjs';
import { press, serveLibrary } from '../support/library-browser.mjs';

const OPEN = `document.querySelector('[data-settings-open]')`;
const OUTER = `document.querySelector('dialog.nv-modal[data-size="xl"]')`;
const INNER = `${OUTER}.querySelector('dialog.nv-modal')`;
const RESET = `[...${OUTER}.querySelectorAll('.nv-group-nav__panel:not([hidden]) button')].find((button) => button.textContent.startsWith('Khôi phục mặc định'))`;
const CONFIRM = `[...${INNER}.querySelectorAll('button')].find((button) => button.textContent === 'Khôi phục')`;

const chrome = findChrome();
let library;

before(async () => {
  if (chrome) library = await serveLibrary();
});

after(() => library?.close());

async function openConfirm(browser) {
  await browser.openPage(`${library.origin}/`);
  await browser.waitFor(OPEN);
  await browser.evaluate(`${OPEN}.click()`);
  await browser.waitFor(`${OUTER}.open && ${RESET}`);
  await browser.evaluate(`${RESET}.focus()`);
  await press(browser, 'Enter');
  await browser.waitFor(`${INNER}?.open && ${INNER}.contains(document.activeElement)`);
}

async function outerStaysOpenThenClosesWithEscape(browser) {
  await browser.waitFor(`!${INNER}?.open`, 3000);
  await sleep(300);
  assert.equal(await browser.evaluate(`${OUTER}.open`), true);
  await browser.evaluate(`${OUTER}.querySelector('[role="tab"]').focus()`);
  await press(browser, 'Escape');
  await browser.waitFor(`!${OUTER}.open`, 3000);
}

test(
  'đóng hộp xác nhận lồng bên trong không đóng hộp Cài đặt bên ngoài',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    for (const close of ['confirm', 'escape']) {
      const browser = await launchChrome({ width: 1280, height: 800 });
      try {
        await openConfirm(browser);
        if (close === 'confirm') await browser.evaluate(`${CONFIRM}.click()`);
        else await press(browser, 'Escape');
        await outerStaysOpenThenClosesWithEscape(browser);
      } catch (error) {
        error.message = `${close}: ${error.message}`;
        throw error;
      } finally {
        await browser.close();
      }
    }
  },
);
