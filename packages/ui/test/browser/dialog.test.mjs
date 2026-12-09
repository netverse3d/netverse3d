import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { findChrome, launchChrome, sleep } from '../../../../scripts/browser/cdp.mjs';
import { press, serveFixture } from '../support/library-browser.mjs';

const DIALOG = `document.querySelector('dialog.nv-modal[aria-labelledby="fixture-dialog-title"]')`;
const WELCOME = `document.querySelector('dialog[aria-labelledby="fixture-welcome-title"]')`;
const VIEWPORT = `${DIALOG}?.querySelector('.nv-dialog__viewport')`;
const CONFIRM = `document.querySelector('dialog.nv-confirm')`;
const chrome = findChrome();
let fixture;

before(async () => {
  if (chrome) fixture = await serveFixture('dialog-steps');
});

after(() => fixture?.close());

async function withBrowser(context, run, reducedMotion = false) {
  if (!chrome) {
    context.skip('không có Chrome');
    return;
  }
  const browser = await launchChrome({ width: 1024, height: 900 });
  try {
    if (reducedMotion)
      await browser.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
      });
    await browser.openPage(`${fixture.origin}/`);
    await browser.waitFor(`Boolean(document.querySelector('[data-open]'))`);
    await run(browser);
  } finally {
    await browser.close();
  }
}

const height = (browser) =>
  browser.evaluate(`Math.round(${VIEWPORT}.getBoundingClientRect().height)`);

async function openSettled(browser) {
  await browser.evaluate(`document.querySelector('[data-open]').click()`);
  await browser.waitFor(`Boolean(${VIEWPORT})`);
  const open = await browser.evaluate(`${DIALOG}.getAnimations().length > 0`);
  await browser.waitFor(`${DIALOG}.getAnimations().length === 0`);
  await sleep(500);
  return open;
}

const HEIGHT_TRANSITION = `${VIEWPORT}.getAnimations().find((animation) => animation.transitionProperty === 'height')`;

async function watchHeightTransitions(browser) {
  await browser.evaluate(`(() => {
    window.__heightTransitions = 0;
    ${VIEWPORT}.addEventListener('transitionrun', (event) => {
      if (event.propertyName === 'height') window.__heightTransitions += 1;
    });
  })()`);
}

async function toggle(browser) {
  await browser.evaluate(`${DIALOG}.querySelector('[data-toggle]').click()`);
}

test(
  'hộp thoại mở có chuyển động và đổi bước thì đổi cỡ dần, không nhảy',
  { timeout: 120000 },
  (context) =>
    withBrowser(context, async (browser) => {
      assert.ok(await openSettled(browser), 'mở hộp thoại phải có chuyển động');
      const overflow = () => browser.evaluate(`getComputedStyle(${VIEWPORT}).overflowX`);
      assert.equal(await overflow(), 'visible', 'đứng yên thì không cắt quầng sáng của ô');
      const start = await height(browser);
      await browser.evaluate(`${DIALOG}.querySelector('[data-toggle]').click()`);
      await browser.waitFor(`${VIEWPORT}.dataset.resizing === 'true'`);
      assert.deepEqual(
        await browser.evaluate(
          `(({ overflowX, overflowY }) => [overflowX, overflowY])(getComputedStyle(${VIEWPORT}))`,
        ),
        ['visible', 'clip'],
        'đang đổi cỡ chỉ cắt theo chiều dọc',
      );
      const stepTransform = await browser.evaluate(
        `getComputedStyle(${DIALOG}.querySelector('.nv-dialog__step')).transform`,
      );
      assert.equal(stepTransform, 'none', 'nội dung bước mới không trượt ngang');
      await browser.waitFor(`!${VIEWPORT}.dataset.resizing`);
      assert.equal(await overflow(), 'visible', 'đổi cỡ xong thì thôi cắt');
      const tall = await height(browser);
      assert.ok(tall > start + 100, `cao lên khi thêm ô: ${start} → ${tall}`);
      await toggle(browser);
      await browser.waitFor(`!${VIEWPORT}.dataset.resizing`);
      await browser.waitFor(`Math.round(${VIEWPORT}.getBoundingClientRect().height) === ${start}`);
      await toggle(browser);
      await browser.waitFor(`Boolean(${HEIGHT_TRANSITION})`);
      const timing = await browser.evaluate(`(() => {
        const transition = ${HEIGHT_TRANSITION};
        transition.pause();
        const duration = transition.effect.getComputedTiming().duration;
        transition.currentTime = duration / 2;
        const middle = Math.round(${VIEWPORT}.getBoundingClientRect().height);
        transition.finish();
        return {
          duration,
          token: getComputedStyle(document.documentElement).getPropertyValue('--ui-motion-panel').trim(),
          middle,
        };
      })()`);
      const tokenMs = timing.token.endsWith('ms')
        ? Number.parseFloat(timing.token)
        : Number.parseFloat(timing.token) * 1000;
      assert.equal(timing.duration, tokenMs, 'đổi cỡ theo token chuyển động panel');
      assert.ok(
        timing.middle > start + 4 && timing.middle < tall - 4,
        `giữa chừng phải là cỡ trung gian: ${start} → ${timing.middle} → ${tall}`,
      );
      await browser.waitFor(`!${VIEWPORT}.dataset.resizing`);
      assert.ok(
        await browser.evaluate(
          `Boolean(${DIALOG}.querySelector('.nv-dialog__step[data-dialog-step="tall"]'))`,
        ),
      );
    }),
);

test(
  'khi người dùng chọn giảm chuyển động, hộp thoại đổi cỡ tức thì',
  { timeout: 120000 },
  (context) =>
    withBrowser(
      context,
      async (browser) => {
        await openSettled(browser);
        const start = await height(browser);
        await watchHeightTransitions(browser);
        await toggle(browser);
        await browser.waitFor(
          `Math.round(${VIEWPORT}.getBoundingClientRect().height) > ${start + 100}`,
        );
        await sleep(400);
        assert.equal(
          await browser.evaluate('window.__heightTransitions'),
          0,
          'không có chuyển động đổi cỡ',
        );
        assert.equal(await browser.evaluate(`Boolean(${VIEWPORT}.dataset.resizing)`), false);
      },
      true,
    ),
);

test(
  'hộp xác nhận: ở lại, Escape hay bấm ra nền đều không thực hiện, xác nhận mới thực hiện',
  { timeout: 120000 },
  (context) =>
    withBrowser(context, async (browser) => {
      const confirmed = () =>
        browser.evaluate(`document.querySelector('[data-confirmed]').textContent`);
      const openConfirm = async () => {
        await browser.evaluate(`document.querySelector('[data-confirm-open]').click()`);
        await browser.waitFor(
          `${CONFIRM}?.open && document.activeElement?.matches('[data-confirm-accept]')`,
        );
      };
      await openConfirm();
      for (const type of ['mousePressed', 'mouseReleased']) {
        await browser.send('Input.dispatchMouseEvent', {
          type,
          x: 8,
          y: 8,
          button: 'left',
          clickCount: 1,
        });
      }
      await sleep(300);
      assert.equal(
        await browser.evaluate(`${CONFIRM}.open`),
        true,
        'bấm ra nền ngoài hộp không đóng hộp',
      );
      await browser.evaluate(`${CONFIRM}.querySelector('[data-confirm-cancel]').click()`);
      await browser.waitFor(`!${CONFIRM}.open`);
      await openConfirm();
      await press(browser, 'Escape');
      await browser.waitFor(`!${CONFIRM}.open`);
      assert.equal(await confirmed(), '0');
      await openConfirm();
      await browser.evaluate(`${CONFIRM}.querySelector('[data-confirm-accept]').click()`);
      await browser.waitFor(`!${CONFIRM}.open`);
      assert.equal(await confirmed(), '1');
    }),
);

test(
  'hộp bắt buộc mở chồng lên hộp đang đóng vẫn nhận con trỏ, không có nút đóng, bấm Escape mấy lần cũng không đóng',
  { timeout: 120000 },
  (context) =>
    withBrowser(context, async (browser) => {
      await openSettled(browser);
      await browser.evaluate(`${DIALOG}.querySelector('[data-finish]').click()`);
      await browser.waitFor(`${WELCOME}?.open`);
      await press(browser, 'Escape');
      await browser.waitFor(`${WELCOME}.open && !${DIALOG}.open`);
      await sleep(400);
      assert.equal(
        await browser.evaluate(`document.activeElement?.name`),
        'welcome-name',
        'con trỏ phải ở ô đầu của hộp mới',
      );
      assert.equal(
        await browser.evaluate(`Boolean(${WELCOME}.querySelector('.nv-icon-button'))`),
        false,
      );
      await press(browser, 'Escape');
      await press(browser, 'Escape');
      await sleep(300);
      assert.equal(
        await browser.evaluate(`${WELCOME}.open`),
        true,
        'Escape không đóng hộp bắt buộc',
      );
      await browser.evaluate(`${WELCOME}.querySelector('[data-welcome-done]').click()`);
      await browser.waitFor(`!${WELCOME}.open`);
    }),
);

test('ô được trình duyệt tự điền giữ màu chữ của giao diện', { timeout: 120000 }, (context) =>
  withBrowser(context, async (browser) => {
    await openSettled(browser);
    const rule = await browser.evaluate(`(() => {
      for (const sheet of document.styleSheets) {
        for (const rule of sheet.cssRules) {
          const inner = rule.cssRules ? [...rule.cssRules] : [rule];
          for (const item of inner) {
            if (item.selectorText?.includes(':autofill')) return {
              fill: item.style.getPropertyValue('-webkit-text-fill-color'),
              transition: item.style.getPropertyValue('transition'),
            };
          }
        }
      }
      return null;
    })()`);
    assert.ok(rule, 'phải có quy tắc cho ô tự điền');
    assert.equal(rule.fill, 'var(--ui-text)');
    assert.match(rule.transition, /background-color/);
  }),
);
