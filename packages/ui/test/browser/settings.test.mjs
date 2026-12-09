import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { findChrome, launchChrome } from '../../../../scripts/browser/cdp.mjs';
import { press, serveFixture } from '../support/library-browser.mjs';

const DIALOG = `document.querySelector('dialog.nv-modal[data-size="xl"]')`;
const LIST = `document.querySelector('[role="tablist"]')`;
const TABS = `[...document.querySelectorAll('[role="tab"]')]`;
const SELECTED = `${TABS}.find((tab) => tab.getAttribute('aria-selected') === 'true')?.textContent`;
const FOCUSED = `document.activeElement.textContent`;
const LONG_ROW = `document.querySelector('[data-row="long"]')`;

const chrome = findChrome();
let fixture;

before(async () => {
  if (chrome) fixture = await serveFixture('settings');
});

after(() => fixture?.close());

async function openSettings(width, height) {
  const browser = await launchChrome({ width, height });
  await browser.openPage(`${fixture.origin}/`);
  await browser.waitFor(
    `${DIALOG}?.open && ${TABS}.length === 8 && ${DIALOG}.getAnimations().length === 0`,
  );
  return browser;
}

async function selects(browser, label) {
  await browser
    .waitFor(`${SELECTED} === '${label}' && ${FOCUSED} === '${label}'`, 3000)
    .catch(() => {});
  assert.equal(await browser.evaluate(SELECTED), label);
  assert.equal(await browser.evaluate(FOCUSED), label);
}

async function controlStaysInside(browser) {
  return browser.evaluate(`(() => {
    const row = ${LONG_ROW}.getBoundingClientRect();
    const control = ${LONG_ROW}.querySelector('.nv-segmented').getBoundingClientRect();
    const panel = document.querySelector('[role="tabpanel"]').getBoundingClientRect();
    return control.left >= row.left && control.right <= row.right + 0.5 &&
      control.right <= panel.right + 0.5 && row.right <= panel.right + 0.5 && control.width > 100;
  })()`);
}

test(
  'điều hướng nhóm đi bằng phím mũi tên, bỏ qua mục khoá và có vai trò cho trình đọc màn hình',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    const browser = await openSettings(1280, 800);
    try {
      assert.equal(await browser.evaluate(`${LIST}.getAttribute('aria-label')`), 'Nhóm cài đặt');
      assert.equal(await browser.evaluate(`${LIST}.getAttribute('aria-orientation')`), 'vertical');
      assert.equal(await browser.evaluate(SELECTED), 'Đồ hoạ');
      assert.equal(
        await browser.evaluate(
          `document.querySelector('[role="tabpanel"]').getAttribute('aria-labelledby') === ${TABS}[0].id`,
        ),
        true,
      );
      await browser.evaluate(`${TABS}[0].focus()`);
      await press(browser, 'ArrowDown');
      await selects(browser, 'Giao diện');
      assert.equal(
        await browser.evaluate(`(() => {
          const panel = document.querySelector('[role="tabpanel"]:not([hidden])').getBoundingClientRect();
          const list = ${LIST}.getBoundingClientRect();
          return panel.left > list.right && panel.top === list.top;
        })()`),
        true,
      );
      await press(browser, 'ArrowDown');
      await selects(browser, 'Điều khiển');
      await press(browser, 'ArrowDown');
      await selects(browser, 'Đồ hoạ');
      await press(browser, 'ArrowUp');
      await selects(browser, 'Điều khiển');
    } finally {
      await browser.close();
    }
  },
);

test('mục khoá có nhãn, không chọn được bằng chuột', { timeout: 120000 }, async (context) => {
  if (!chrome) {
    context.skip('không có Chrome');
    return;
  }
  const browser = await openSettings(1280, 800);
  try {
    const locked = `${TABS}.find((tab) => tab.textContent.startsWith('Âm thanh'))`;
    assert.equal(await browser.evaluate(`${locked}.textContent`), 'Âm thanhSau');
    assert.equal(await browser.evaluate(`${locked}.disabled`), true);
    await browser.evaluate(
      `${locked}.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))`,
    );
    await browser.evaluate(`${locked}.click()`);
    assert.equal(await browser.evaluate(SELECTED), 'Đồ hoạ');
    assert.equal(
      await browser.evaluate(`document.querySelectorAll('[role="tabpanel"]:not([hidden])').length`),
      1,
    );
  } finally {
    await browser.close();
  }
});

test(
  'ở 390 × 844 hộp chiếm toàn màn, nhóm thành hàng cuộn ngang, trang không cuộn ngang',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    const browser = await openSettings(390, 844);
    try {
      assert.deepEqual(
        await browser.evaluate(`(() => {
          const box = ${DIALOG}.getBoundingClientRect();
          return [box.left, box.top, box.width, box.height];
        })()`),
        [0, 0, 390, 844],
      );
      assert.equal(await browser.evaluate(`getComputedStyle(${LIST}).overflowX`), 'auto');
      assert.equal(await browser.evaluate(`${LIST}.scrollWidth > ${LIST}.clientWidth`), true);
      assert.equal(
        await browser.evaluate(
          `new Set(${TABS}.map((tab) => tab.getBoundingClientRect().top)).size`,
        ),
        1,
      );
      assert.equal(
        await browser.evaluate(`document.documentElement.scrollWidth <= innerWidth`),
        true,
      );
      assert.equal(
        await browser.evaluate(`${LIST}.getAttribute('aria-orientation')`),
        'horizontal',
      );
      await browser.evaluate(`${TABS}[0].focus()`);
      await press(browser, 'ArrowRight');
      await selects(browser, 'Giao diện');
    } finally {
      await browser.close();
    }
  },
);

test(
  'dòng cài đặt có nhãn dài không đẩy ô điều khiển ra ngoài khung',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    for (const [width, height] of [
      [1280, 800],
      [390, 844],
    ]) {
      const browser = await openSettings(width, height);
      try {
        assert.equal(await controlStaysInside(browser), true, `${width}`);
      } finally {
        await browser.close();
      }
    }
  },
);
