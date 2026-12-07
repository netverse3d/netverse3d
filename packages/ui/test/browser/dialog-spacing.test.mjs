import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { findChrome, launchChrome, sleep } from '../../../../scripts/browser/cdp.mjs';
import { press, serveLibrary } from '../support/library-browser.mjs';

const OPEN = `document.querySelector('[data-settings-open]')`;
const OUTER = `document.querySelector('dialog.nv-modal[data-size="xl"]')`;
const INNER = `${OUTER}.querySelector('dialog.nv-modal')`;
const RESET = `[...${OUTER}.querySelectorAll('.nv-group-nav__panel:not([hidden]) button')].find((button) => button.textContent.startsWith('Khôi phục mặc định'))`;
const SURFACE = `${INNER}.querySelector('.nv-dialog')`;

const chrome = findChrome();
let library;

before(async () => {
  if (chrome) library = await serveLibrary();
});

after(() => library?.close());

async function openConfirm(width, height) {
  const browser = await launchChrome({ width, height });
  await browser.openPage(`${library.origin}/`);
  await browser.waitFor(OPEN);
  await browser.evaluate(`${OPEN}.click()`);
  await browser.waitFor(`${OUTER}.open && ${RESET}`);
  await browser.evaluate(`${RESET}.focus()`);
  await press(browser, 'Enter');
  await browser.waitFor(`${INNER}?.open && ${SURFACE}`);
  await browser.evaluate('document.fonts.ready');
  await sleep(300);
  return browser;
}

function measure(browser) {
  return browser.evaluate(`(() => {
    const round = (value) => Math.round(value * 2) / 2;
    const surface = ${SURFACE};
    const box = surface.getBoundingClientRect();
    const blocks = [...surface.children].map((child) => child.getBoundingClientRect());
    const buttons = [...surface.querySelectorAll('.nv-dialog__actions > button')].map((button) =>
      button.getBoundingClientRect(),
    );
    const title = surface.querySelector('.nv-panel__title');
    return {
      size: ${INNER}.dataset.size,
      blocks: surface.children.length,
      gaps: blocks.slice(1).map((block, index) => round(block.top - blocks[index].bottom)),
      padding: [
        round(blocks[0].top - box.top),
        round(box.right - Math.max(...blocks.map((block) => block.right))),
        round(box.bottom - blocks.at(-1).bottom),
        round(Math.min(...blocks.map((block) => block.left)) - box.left),
      ],
      buttonGap: round(buttons[1].left - buttons[0].right),
      titleHeight: title.getBoundingClientRect().height,
      titleFont: parseFloat(getComputedStyle(title).fontSize),
    };
  })()`);
}

test(
  'hộp xác nhận khôi phục ở 1440 × 900: các khối cách 24px, đệm 24px, hai nút cách 12px, tiêu đề một dòng',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    const browser = await openConfirm(1440, 900);
    try {
      const box = await measure(browser);
      assert.equal(box.size, 'lg');
      assert.equal(box.blocks, 4);
      assert.deepEqual(box.gaps, [24, 24, 24]);
      assert.deepEqual(box.padding, [24, 24, 24, 24]);
      assert.equal(box.buttonGap, 12);
      assert.ok(box.titleHeight < box.titleFont * 2, `${box.titleHeight}`);
    } finally {
      await browser.close();
    }
  },
);

test(
  'hộp xác nhận khôi phục ở 390 × 844 không cuộn ngang và không cắt chữ',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    const browser = await openConfirm(390, 844);
    try {
      assert.equal(
        await browser.evaluate(`(() => {
          const box = ${INNER}.getBoundingClientRect();
          return box.left >= 0 && box.right <= innerWidth && ${INNER}.scrollWidth <= ${INNER}.clientWidth;
        })()`),
        true,
      );
      assert.deepEqual(
        await browser.evaluate(`(() => {
          const surface = ${SURFACE};
          const box = surface.getBoundingClientRect();
          return [...surface.querySelectorAll('*')]
            .filter((element) => {
              const rect = element.getBoundingClientRect();
              const overflows = element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 0;
              return overflows || rect.left < box.left - 0.5 || rect.right > box.right + 0.5;
            })
            .map((element) => element.className || element.tagName);
        })()`),
        [],
      );
      assert.deepEqual((await measure(browser)).gaps, [24, 24, 24]);
    } finally {
      await browser.close();
    }
  },
);
