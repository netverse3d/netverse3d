import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { findChrome, launchChrome } from '../../../../scripts/browser/cdp.mjs';
import { serveFixture } from '../support/library-browser.mjs';

const chrome = findChrome();
let fixture;

before(async () => {
  if (chrome) fixture = await serveFixture('media');
});

after(() => fixture?.close());

test(
  'ảnh tải xong thì hiện, ảnh hỏng thì ảnh đại diện quay về chữ viết tắt',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    const browser = await launchChrome({ width: 800, height: 600 });
    try {
      await browser.openPage(`${fixture.origin}/`);
      const inside = (name) => `document.querySelector('[data-fixture="${name}"]')`;
      await browser.waitFor(
        `${inside('good')}?.querySelector('img.nv-avatar')?.dataset.media === 'ready'`,
      );
      await browser.waitFor(
        `${inside('stage')}?.querySelector('img.nv-media')?.dataset.media === 'ready'`,
      );
      await browser.waitFor(
        `!${inside('broken')}?.querySelector('img') && ${inside('broken')}?.querySelector('.nv-avatar[data-initials]')?.textContent === 'BR'`,
      );
      assert.ok(true);
    } finally {
      await browser.close();
    }
  },
);
