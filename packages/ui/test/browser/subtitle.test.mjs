import assert from 'node:assert/strict';
import test from 'node:test';
import { findChrome, launchChrome } from '../../../../scripts/browser/cdp.mjs';
import { serveLibrary } from '../support/library-browser.mjs';

test('phụ đề có tên người nói và vừa chiều ngang ở 390px', async (context) => {
  if (!findChrome()) {
    context.skip('không có Chrome');
    return;
  }
  const library = await serveLibrary();
  context.after(() => library.close());
  const browser = await launchChrome({ width: 390, height: 844 });
  context.after(() => browser.close());
  await browser.openPage(`${library.origin}/`);
  await browser.waitFor("document.querySelector('select[name=target] option[value=subtitle]')");
  await browser.evaluate(`(() => {
    const target = document.querySelector('select[name=target]');
    target.value = 'subtitle';
    target.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await browser.waitFor(
    "document.querySelector('.nv-subtitle [data-variant=meta]')?.textContent === 'Chủ tiệm'",
  );
  const caption = await browser.evaluate(`(() => {
    const subtitle = document.querySelector('.nv-subtitle');
    subtitle.scrollIntoView({ block: 'center' });
    const bounds = subtitle.getBoundingClientRect();
    return {
      text: subtitle.textContent,
      live: subtitle.getAttribute('role'),
      language: subtitle.lang,
      fits: bounds.left >= 0 && bounds.right <= window.innerWidth,
    };
  })()`);
  assert.deepEqual(caption, {
    text: 'Chủ tiệmMời bạn chọn một máy đang trống.',
    live: 'status',
    language: 'vi',
    fits: true,
  });
  const screenshot = process.env.NETVERSE_SUBTITLE_SCREENSHOT;
  if (screenshot) await browser.screenshot(screenshot);
});
