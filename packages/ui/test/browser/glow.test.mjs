import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { findChrome, launchChrome } from '../../../../scripts/browser/cdp.mjs';
import { serveFixture } from '../support/library-browser.mjs';

const chrome = findChrome();
let fixture;

before(async () => {
  if (chrome) fixture = await serveFixture('glow');
});

after(() => fixture?.close());

const filterOf = (selector) => `getComputedStyle(document.querySelector('${selector}')).filter`;

test(
  'nút mặc định không có bóng màu, kể cả nút đóng của hộp thoại và chuông; truyền glow thì vẫn bật',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    const browser = await launchChrome({ width: 800, height: 600 });
    try {
      await browser.openPage(`${fixture.origin}/`);
      await browser.waitFor(`document.querySelector('dialog[open] button[aria-label="Close"]')`);
      for (const selector of [
        '[data-glow-case="button-default"]',
        '[data-glow-case="icon-default"]',
        '[data-glow-case="bell"]',
        'dialog[open] button[aria-label="Close"]',
      ]) {
        assert.equal(await browser.evaluate(filterOf(selector)), 'none', selector);
      }
      for (const selector of [
        '[data-glow-case="button-soft"]',
        '[data-glow-case="button-strong"]',
        '[data-glow-case="icon-soft"]',
      ]) {
        assert.match(await browser.evaluate(filterOf(selector)), /drop-shadow/, selector);
      }
    } finally {
      await browser.close();
    }
  },
);
