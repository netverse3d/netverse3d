import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { findChrome, launchChrome, sleep } from '../../../../scripts/browser/cdp.mjs';
import { press, serveFixture } from '../support/library-browser.mjs';

const ZONES = ['status', 'context-action', 'launcher', 'state-bar', 'notices'];
const STATES = ['expanded', 'compact', 'hidden'];
const SCREENS = [
  [390, 844],
  [1440, 900],
];

const chrome = findChrome();
let fixture;

before(async () => {
  if (chrome) fixture = await serveFixture('hud-frame');
});

after(() => fixture?.close());

async function openHud(width, height, states = {}) {
  const browser = await launchChrome({ width, height });
  const query = new URLSearchParams(states).toString();
  await browser.openPage(`${fixture.origin}/${query ? `?${query}` : ''}`);
  await browser.waitFor(`document.querySelectorAll('.nv-hud-zone').length === 5`);
  await sleep(200);
  return browser;
}

const zoneBoxes = `Object.fromEntries([...document.querySelectorAll('.nv-hud-zone')].map((zone) => {
  const box = zone.getBoundingClientRect();
  return [zone.dataset.zone, { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height }];
}))`;

const frameBox = `(() => {
  const box = document.querySelector('.nv-hud__frame').getBoundingClientRect();
  return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
})()`;

function intersects(a, b) {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

test('khung HUD vẽ đủ năm vùng ở cả ba trạng thái', { timeout: 120000 }, async (context) => {
  if (!chrome) {
    context.skip('không có Chrome');
    return;
  }
  for (const state of STATES) {
    const browser = await openHud(1440, 900, Object.fromEntries(ZONES.map((z) => [z, state])));
    try {
      const shown = await browser.evaluate(
        `[...document.querySelectorAll('.nv-hud-zone')].map((zone) => [zone.dataset.zone, zone.dataset.state])`,
      );
      assert.deepEqual(shown.map(([zone]) => zone).sort(), [...ZONES].sort());
      for (const [zone, shownState] of shown) assert.equal(shownState, state, zone);
    } finally {
      await browser.close();
    }
  }
});

test(
  'các vùng không giao nhau khi cùng mở ở 390 × 844 và 1440 × 900',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    for (const [width, height] of SCREENS) {
      const browser = await openHud(width, height);
      try {
        const boxes = await browser.evaluate(zoneBoxes);
        const frame = await browser.evaluate(frameBox);
        for (const zone of ZONES) {
          const box = boxes[zone];
          assert.ok(box.width > 0 && box.height > 0, `${width}: ${zone} có kích thước`);
          assert.ok(
            box.left >= frame.left &&
              box.top >= frame.top &&
              box.right <= frame.right &&
              box.bottom <= frame.bottom,
            `${width}: ${zone} nằm trong khung`,
          );
        }
        for (const [index, first] of ZONES.entries()) {
          for (const second of ZONES.slice(index + 1)) {
            assert.ok(
              !intersects(boxes[first], boxes[second]),
              `${width}: ${first} giao ${second}`,
            );
          }
        }
      } finally {
        await browser.close();
      }
    }
  },
);

test(
  'vùng ở góc cách mép đúng cỡ cắt của khung và cắt cùng góc nhỏ hơn một bậc',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    for (const [width, height] of SCREENS) {
      const browser = await openHud(width, height);
      try {
        const boxes = await browser.evaluate(zoneBoxes);
        const frame = await browser.evaluate(frameBox);
        const frameCut = await browser.evaluate(
          `parseFloat(getComputedStyle(document.querySelector('.nv-hud__frame')).getPropertyValue('--nv-cut'))`,
        );
        const zoneCuts = await browser.evaluate(
          `[...document.querySelectorAll('.nv-hud-zone > .nv-shape')].map((shape) => getComputedStyle(shape).getPropertyValue('--nv-cut').trim())`,
        );
        const sceneClip = await browser.evaluate(
          `getComputedStyle(document.querySelector('.nv-hud__scene')).clipPath`,
        );
        assert.equal(frameCut, 20);
        assert.equal(boxes.status.left - frame.left, frameCut, `${width}: status trái`);
        assert.equal(boxes.status.top - frame.top, frameCut, `${width}: status trên`);
        assert.equal(frame.right - boxes.launcher.right, frameCut, `${width}: launcher phải`);
        assert.equal(boxes.launcher.top - frame.top, frameCut, `${width}: launcher trên`);
        assert.equal(
          frame.bottom - boxes['state-bar'].bottom,
          frameCut,
          `${width}: state-bar dưới`,
        );
        assert.ok(zoneCuts.length > 0);
        for (const cut of zoneCuts) assert.equal(cut, '12px', `${width}: cỡ cắt của vùng`);
        assert.match(sceneClip, /^polygon/, `${width}: nền cảnh bị cắt theo góc khung`);
      } finally {
        await browser.close();
      }
    }
  },
);

test(
  'vùng ẩn không chiếm chỗ và không nhận focus bàn phím',
  { timeout: 120000 },
  async (context) => {
    if (!chrome) {
      context.skip('không có Chrome');
      return;
    }
    for (const [width, height] of SCREENS) {
      const browser = await openHud(width, height, { launcher: 'hidden', status: 'hidden' });
      try {
        const boxes = await browser.evaluate(zoneBoxes);
        const frame = await browser.evaluate(frameBox);
        for (const zone of ['launcher', 'status']) {
          assert.equal(boxes[zone].width, 0, `${width}: ${zone} rộng 0`);
          assert.equal(boxes[zone].height, 0, `${width}: ${zone} cao 0`);
        }
        if (width > 700) {
          assert.equal(boxes.notices.top - frame.top, 20, 'notices lên chỗ của launcher');
        }
        const hiddenButtons = `[...document.querySelectorAll('.nv-hud-zone[data-state="hidden"] button')]`;
        assert.ok((await browser.evaluate(`${hiddenButtons}.length`)) > 0);
        await browser.evaluate(`${hiddenButtons}.forEach((button) => button.focus())`);
        assert.equal(
          await browser.evaluate(
            `Boolean(document.activeElement.closest('[data-state="hidden"]'))`,
          ),
          false,
        );
        const visited = [];
        for (let step = 0; step < 12; step += 1) {
          await press(browser, 'Tab');
          visited.push(
            await browser.evaluate(
              `document.activeElement.closest('.nv-hud-zone')?.dataset.zone ?? null`,
            ),
          );
        }
        assert.ok(visited.includes('state-bar'), `${width}: Tab đi qua vùng đang hiện`);
        assert.ok(!visited.includes('launcher'), `${width}: Tab bỏ qua launcher đã ẩn`);
        assert.ok(!visited.includes('status'), `${width}: Tab bỏ qua status đã ẩn`);
      } finally {
        await browser.close();
      }
    }
  },
);
