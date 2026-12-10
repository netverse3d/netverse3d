import assert from 'node:assert/strict';
import {
  closeSync,
  createReadStream,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { after, before, test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { consoleErrorsOf, findChrome, launchChrome, sleep } from '../../../scripts/browser/cdp.mjs';
import { FAKE_PEOPLE } from '../dev/fake-people.ts';
import {
  FIXTURE_PLAYERS,
  hasFixtureAccess,
  identityCalls,
  serveIdentityFixture,
  setFixtureNames,
  setFixtureSignedUp,
  TAKEN_USERNAME,
} from './identity-fixture.ts';
import { deliverFixtureNotice, serveInboxFixture } from './inbox-fixture.ts';
import {
  FIXTURE_PRESETS,
  FIXTURE_PROVIDER_AVATAR,
  mediaCalls,
  serveMediaFixture,
} from './media-fixture.ts';
import { HUD_ZONE_NAMES, zoneStates, type PlayerMode } from '../src/ui/hud-zones.ts';

type StageState = Record<string, string>;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'out');
const PAGE_TIMEOUT = 90000;
const POLL_INTERVAL = 250;
const LFS_HEAD = 'version https://git-lfs';
const STAGE_STATE = "JSON.stringify({ ...(document.querySelector('#stage')?.dataset ?? {}) })";
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.txt': 'text/plain',
};

const chrome = findChrome();
let server: ReturnType<typeof createServer> | undefined;
let origin = '';
let workerRevision = 1;
let apiRequests = 0;
let disconnectHome = false;
let languageUnavailable = false;
let failedLanguageRequests = 0;
let englishUnavailable = false;
let englishDelay: Promise<void> | null = null;
const ENGLISH_PACK_TEXT = 'The room did not respond. Try again in a moment.';
const VIETNAMESE_PACK_TEXT = 'Phòng chưa phản hồi yêu cầu của bạn.';

function fileFor(pathname: string): string | null {
  const clean = pathname.split('?')[0] ?? '/';
  const direct = resolve(join(OUT, clean));
  if (!direct.startsWith(OUT)) return null;
  if (existsSync(direct) && statSync(direct).isFile()) return direct;
  const page = clean.endsWith('/') ? join(direct, 'index.html') : `${direct}.html`;
  return existsSync(page) ? page : null;
}

before(async () => {
  server = createServer((request, response) => {
    const pathname = request.url?.split('?')[0];
    if (pathname === '/api/pwa-test') {
      response.writeHead(200, { 'Cache-Control': 'no-store' }).end(String(++apiRequests));
      return;
    }
    if (pathname === '/' && disconnectHome) {
      response.destroy();
      return;
    }
    if (request.url?.startsWith('/api/identity/v1/')) {
      void serveIdentityFixture(request, response);
      return;
    }
    if (request.url?.startsWith('/api/media')) {
      void serveMediaFixture(request, response, hasFixtureAccess);
      return;
    }
    if (request.url?.startsWith('/api/notification/v1/inbox')) {
      serveInboxFixture(request, response);
      return;
    }
    const file = fileFor(decodeURIComponent(request.url ?? '/'));
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    if (pathname === '/sw.js') {
      response
        .writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-cache' })
        .end(`${readFileSync(file, 'utf8')}\n/* test revision ${workerRevision} */`);
      return;
    }
    if (languageUnavailable && pathname?.startsWith('/_next/static/') && file.endsWith('.js')) {
      if (readFileSync(file, 'utf8').includes(VIETNAMESE_PACK_TEXT)) {
        failedLanguageRequests += 1;
        response.writeHead(503, { 'Cache-Control': 'no-store' }).end();
        return;
      }
    }
    const sendFile = () => {
      if (response.destroyed) return;
      response.writeHead(200, {
        'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      });
      createReadStream(file).pipe(response);
    };
    if (
      (englishUnavailable || englishDelay) &&
      pathname?.startsWith('/_next/static/') &&
      file.endsWith('.js') &&
      readFileSync(file, 'utf8').includes(ENGLISH_PACK_TEXT)
    ) {
      if (englishUnavailable) {
        response.writeHead(503, { 'Cache-Control': 'no-store' }).end();
      } else {
        void englishDelay?.then(sendFile);
      }
      return;
    }
    sendFile();
  });
  await new Promise<void>((ready) => server?.listen(0, '127.0.0.1', ready));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('static server has no port');
  origin = `http://127.0.0.1:${address.port}`;
});

after(() => server?.close());

type BrowserSession = Awaited<ReturnType<typeof launchChrome>> & {
  evaluate<T = unknown>(expression: string): Promise<T>;
  send(method: string, params?: Record<string, unknown>): Promise<unknown>;
  waitFor(expression: string, timeout?: number): Promise<void>;
};

const STATUS_CARD = `document.querySelector('[data-status-card]')`;
const DEBUG_PANEL = `document.querySelector('[data-hud-stat]')?.closest('[role="status"]')`;
const DEBUG_CONTROLS = [
  '[data-hud-stat="fps"]',
  '[data-hud-stat="calls"]',
  '[data-hud-stat="triangles"]',
  '[data-hud-shop]',
  '[data-hud-quality]',
  '[data-hud-contact-shadows]',
];
const MEASURED_STAGE_ATTRIBUTES = [
  'ready',
  'face',
  'recipe',
  'lighting',
  'rebuilds',
  'frames',
  'restored',
  'quality',
  'roomAvailable',
];
const SEAT_DESKTOP = `document.querySelector('[data-seat-desktop]')`;
const DESKTOP_RESTORE = `document.querySelector('[data-desktop-restore]')`;
const PWA_BUTTON = `[...document.querySelectorAll('button')].find((button) => /^(Cài ứng dụng|Cập nhật ứng dụng)$/.test(button.textContent?.trim() ?? ''))`;

async function overlapArea(browser: BrowserSession, first: string, second: string) {
  return browser.evaluate<number>(`(() => {
    const a = (${first})?.getBoundingClientRect();
    const b = (${second})?.getBoundingClientRect();
    if (!a || !b) return -1;
    return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
      Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  })()`);
}

async function renderPage(
  path: string,
  settled: (state: StageState) => boolean,
  exercise?: (browser: BrowserSession) => Promise<void>,
) {
  if (!chrome) throw new Error('no chrome');
  const browser = (await launchChrome({ width: 1280, height: 720 })) as BrowserSession;
  let state: StageState = {};
  try {
    await browser.openPage(`${origin}${path}`);
    const deadline = Date.now() + PAGE_TIMEOUT;
    while (Date.now() < deadline) {
      state = await browser
        .evaluate<string>(STAGE_STATE)
        .then((json) => JSON.parse(json) as StageState)
        .catch(() => state);
      if (settled(state)) break;
      await sleep(POLL_INTERVAL);
    }
    await exercise?.(browser);
    const dom = await browser
      .evaluate<string>('document.documentElement.outerHTML')
      .catch(() => '');
    const attribute = (name: string) => state[name];
    return { dom, consoleErrors: consoleErrorsOf(browser.stderr), attribute, state };
  } finally {
    await browser.close();
  }
}
function modelsArePointers(): boolean {
  const model = join(OUT, 'game-assets', 'exported', 'player.glb');
  if (!existsSync(model)) return true;
  const head = Buffer.alloc(LFS_HEAD.length);
  const handle = openSync(model, 'r');
  readSync(handle, head, 0, head.length, 0);
  closeSync(handle);
  return head.toString('utf8') === LFS_HEAD;
}

function browserReady(context: TestContext, needsModels = true): boolean {
  if (!existsSync(join(OUT, 'index.html'))) {
    context.skip('chưa có bản xuất tĩnh');
    return false;
  }
  if (needsModels && modelsArePointers()) {
    context.skip('mô hình chỉ là con trỏ LFS, chạy git lfs pull để thử trang');
    return false;
  }
  if (!chrome) {
    context.skip('không tìm thấy Chrome, đặt CHROME_PATH để chạy');
    return false;
  }
  return true;
}

const KEY_CODES: Record<string, number> = {
  Tab: 9,
  Enter: 13,
  Escape: 27,
  ' ': 32,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
};

async function pressKey(browser: BrowserSession, code: string, key: string, hold = 40) {
  const keyCode = KEY_CODES[key] ?? key.toUpperCase().charCodeAt(0);
  await browser.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key,
    code,
    windowsVirtualKeyCode: keyCode,
    nativeVirtualKeyCode: keyCode,
  });
  await sleep(hold);
  await browser.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key,
    code,
    windowsVirtualKeyCode: keyCode,
    nativeVirtualKeyCode: keyCode,
  });
}

async function chooseOption(browser: BrowserSession, field: string, value: string) {
  const focused = await browser.evaluate<boolean>(`(() => {
    const trigger = document.querySelector('${field} [role="combobox"]');
    if (!trigger) return false;
    trigger.focus();
    return document.activeElement === trigger;
  })()`);
  if (!focused) return false;
  await pressKey(browser, 'Enter', 'Enter');
  for (const direction of ['ArrowDown', 'ArrowUp']) {
    for (let step = 0; step < 12; step += 1) {
      await sleep(80);
      const current = await browser.evaluate<string | null>(
        'document.activeElement?.getAttribute("data-value") ?? null',
      );
      if (current === value) {
        await pressKey(browser, 'Enter', 'Enter');
        return true;
      }
      await pressKey(browser, direction, direction);
    }
  }
  return false;
}

const SEAT_ROUTES = [
  [
    ['KeyS', 's'],
    ['KeyD', 'd'],
  ],
  [
    ['KeyW', 'w'],
    ['KeyA', 'a'],
  ],
  [
    ['KeyW', 'w'],
    ['KeyD', 'd'],
  ],
  [
    ['KeyS', 's'],
    ['KeyA', 'a'],
  ],
] as const;

async function pressKeysUntil(
  browser: BrowserSession,
  keys: readonly (readonly [string, string])[],
  condition: string,
) {
  for (const [code, key] of keys) {
    const keyCode = key.toUpperCase().charCodeAt(0);
    await browser.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key,
      code,
      windowsVirtualKeyCode: keyCode,
      nativeVirtualKeyCode: keyCode,
    });
  }
  for (let attempt = 0; attempt < 30; attempt += 1) {
    await sleep(100);
    if (await browser.evaluate<boolean>(`Boolean(${condition})`)) break;
  }
  for (const [code, key] of [...keys].reverse()) {
    const keyCode = key.toUpperCase().charCodeAt(0);
    await browser.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key,
      code,
      windowsVirtualKeyCode: keyCode,
      nativeVirtualKeyCode: keyCode,
    });
  }
}

async function walkToNearbySeat(browser: BrowserSession) {
  const nearbySeat = `document.querySelector('#stage')?.dataset.nearbySeat`;
  for (const route of SEAT_ROUTES) {
    if (await browser.evaluate<boolean>(`Boolean(${nearbySeat})`)) break;
    await pressKeysUntil(browser, route, `Boolean(${nearbySeat})`);
    await sleep(120);
    if (await browser.evaluate<boolean>(`Boolean(${nearbySeat})`)) break;
  }
  const seatState = await browser.evaluate<string>(
    `JSON.stringify({nearby: document.querySelector('#stage')?.dataset.nearbySeat, session: document.querySelector('#stage')?.dataset.sessionSeat})`,
  );
  assert.ok(
    await browser.evaluate<boolean>(`Boolean(${nearbySeat})`),
    `chưa tới gần máy: ${seatState}`,
  );
}

async function walkAwayFromSeat(browser: BrowserSession, seatId?: string) {
  const nearbySeat = `document.querySelector('#stage')?.dataset.nearbySeat`;
  const leftSeat = seatId ? `${nearbySeat} !== ${JSON.stringify(seatId)}` : `!${nearbySeat}`;
  for (const route of SEAT_ROUTES) {
    if (await browser.evaluate<boolean>(`Boolean(${leftSeat})`)) break;
    await pressKeysUntil(browser, route, leftSeat);
    await sleep(120);
    if (await browser.evaluate<boolean>(`Boolean(${leftSeat})`)) break;
  }
  assert.equal(await browser.evaluate<boolean>(leftSeat), true, 'nhân vật vẫn trong tầm máy');
}

test('bản xuất tĩnh có sẵn trước khi thử', () => {
  assert.ok(
    existsSync(join(OUT, 'index.html')),
    'thiếu out/index.html: chạy pnpm --filter @netverse/web-3d build trước',
  );
});

test('bản xuất Việt chỉ tải một gói ngôn ngữ', async (context) => {
  if (!browserReady(context, false)) return;
  if (!readFileSync(join(OUT, 'index.html'), 'utf8').includes('<html lang="vi">')) {
    context.skip('ca này cần bản xuất dùng tiếng Việt');
    return;
  }
  const browser = await launchChrome({ width: 390, height: 844 });
  try {
    await browser.openPage(origin);
    await browser.waitFor(
      "document.querySelector('#gl')?.getAttribute('aria-label') === 'Tiệm net 3D'",
      PAGE_TIMEOUT,
    );
    const requests = (await browser.evaluate(
      "performance.getEntriesByType('resource').map((resource) => new URL(resource.name).pathname)",
    )) as string[];
    const scripts = requests.filter(
      (url) => url.startsWith('/_next/static/') && url.endsWith('.js'),
    );
    const responses = scripts.map((url) => readFileSync(join(OUT, url), 'utf8'));
    assert.equal(responses.filter((text) => text.includes(VIETNAMESE_PACK_TEXT)).length, 1);
    assert.equal(
      responses.some((text) => text.includes('The room did not respond. Try again in a moment.')),
      false,
    );
  } finally {
    await browser.close();
  }
});

test('thử lại gói chữ sau lỗi mạng ngay trên cùng trang', async (context) => {
  if (!browserReady(context, false)) return;
  if (!readFileSync(join(OUT, 'index.html'), 'utf8').includes('<html lang="vi">')) {
    context.skip('ca này cần bản xuất dùng tiếng Việt');
    return;
  }
  const browser = await launchChrome({ width: 390, height: 844 });
  const before = failedLanguageRequests;
  try {
    languageUnavailable = true;
    await browser.openPage(origin);
    await browser.waitFor(
      "document.querySelector('main [role=alert]')?.textContent.includes('Chưa tải được ngôn ngữ.')",
      PAGE_TIMEOUT,
    );
    assert.ok(failedLanguageRequests > before);
    const navigation = await browser.evaluate('performance.timeOrigin');
    languageUnavailable = false;
    await browser.evaluate("document.querySelector('main button')?.click()");
    await browser.waitFor(
      "document.querySelector('#gl')?.getAttribute('aria-label') === 'Tiệm net 3D'",
      PAGE_TIMEOUT,
    );
    assert.equal(await browser.evaluate('performance.timeOrigin'), navigation);
  } finally {
    languageUnavailable = false;
    await browser.close();
  }
});

test('locale giả giữ thao tác và chiều ngang HUD ở 390px', async (context) => {
  if (!browserReady(context, false)) return;
  if (!readFileSync(join(OUT, 'index.html'), 'utf8').includes('<html lang="qps-ploc">')) {
    context.skip('ca này cần NETVERSE_LOCALE_PREVIEW=1 lúc build');
    return;
  }
  const browser = await launchChrome({ width: 390, height: 844 });
  try {
    await browser.openPage(origin);
    await browser.waitFor(
      "document.querySelector('[data-hud-quality]')?.textContent.includes('⟦')",
      PAGE_TIMEOUT,
    );
    assert.equal(
      await browser.evaluate(
        'document.documentElement.scrollWidth === 390 && document.documentElement.clientWidth === 390',
      ),
      true,
    );
    await browser.evaluate(`(() => {
      const account = document.querySelector('button[aria-haspopup="dialog"]');
      if (account?.getBoundingClientRect().right > 390) throw new Error('Account button overflows the viewport');
      account?.click();
    })()`);
    await browser.waitFor("document.querySelector('#account-title')?.textContent.startsWith('⟦')");
    const screenshot = process.env.NETVERSE_LOCALE_SCREENSHOT;
    if (screenshot) await browser.screenshot(screenshot);
  } finally {
    await browser.close();
  }
});

test('trang thử có canvas và nhân vật có mặt, không lỗi console', async (context) => {
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
  );
  assert.match(page.dom, /<canvas[^>]*id="gl"/);
  assert.equal(page.attribute('ready'), 'true', JSON.stringify(page.state));
  assert.equal(page.attribute('face'), 'true');
  assert.equal(page.attribute('recipe'), 'tim-neon');
  assert.equal(page.attribute('lighting'), 'shop-neon');
  assert.ok(Number(page.attribute('frames')) >= 1, `frames=${page.attribute('frames')}`);
  assert.deepEqual(page.consoleErrors, []);
});

test('bản build không có ?debug ẩn bảng gỡ lỗi nhưng cảnh vẫn giữ thuộc tính data để đo', async (context) => {
  if (!browserReady(context)) return;
  let shown: string[] = [];
  let debugPanel = true;
  const page = await renderPage(
    '/?quality=low&measure=1',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      await sleep(500);
      shown = await browser.evaluate<string[]>(
        `${JSON.stringify(DEBUG_CONTROLS)}.filter((selector) => document.querySelector(selector))`,
      );
      debugPanel = await browser.evaluate<boolean>(`Boolean(${DEBUG_PANEL})`);
    },
  );
  assert.deepEqual(shown, [], 'bản build production hiện điều khiển gỡ lỗi');
  assert.equal(debugPanel, false);
  assert.doesNotMatch(page.dom, /data-hud-frame-metrics/);
  for (const name of MEASURED_STAGE_ATTRIBUTES) {
    assert.notEqual(page.state[name], undefined, `thiếu data của cảnh: ${name}`);
  }
  assert.equal(page.attribute('quality'), 'low');
  assert.ok(Number(page.attribute('frames')) >= 1);
  assert.deepEqual(page.consoleErrors, []);
});

test('URL có ?debug hiện bảng gỡ lỗi như cũ trên bản build', async (context) => {
  if (!browserReady(context)) return;
  let shown: string[] = [];
  let metrics = false;
  const page = await renderPage(
    '/?quality=low&measure=1&debug',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      await browser.waitFor(`Boolean(${DEBUG_PANEL})`);
      shown = await browser.evaluate<string[]>(
        `${JSON.stringify(DEBUG_CONTROLS)}.filter((selector) => document.querySelector(selector))`,
      );
      metrics = await browser.evaluate<boolean>(
        `Boolean(document.querySelector('[data-hud-frame-metrics]'))`,
      );
    },
  );
  assert.deepEqual(shown, DEBUG_CONTROLS);
  assert.equal(metrics, true);
  assert.equal(page.attribute('quality'), 'low');
  assert.deepEqual(page.consoleErrors, []);
});

test('HUD không xê dịch khi số FPS đổi số chữ số', async (context) => {
  if (!browserReady(context)) return;
  let positions: number[] = [];
  await renderPage(
    '/?debug',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      positions = await browser.evaluate<number[]>(`(() => {
        const fps = document.querySelector('[data-hud-stat="fps"] strong');
        const calls = document.querySelector('[data-hud-stat="calls"]');
        return ['9', '120', '60'].map((digits) => {
          fps.textContent = digits;
          return calls.getBoundingClientRect().left;
        });
      })()`);
    },
  );
  assert.equal(positions.length, 3);
  assert.equal(new Set(positions).size, 1, `mép trái ô lệnh vẽ: ${positions.join(', ')}`);
});

test('công tắc bóng tiếp đất tắt và bật lại các lượt vẽ trong tiệm', async (context) => {
  if (!browserReady(context)) return;
  const browser = await launchChrome({ width: 1280, height: 720 });
  try {
    await browser.openPage(`${origin}/?quality=low&debug`);
    await browser.waitFor(
      "document.querySelector('#stage')?.dataset.ready === 'true'",
      PAGE_TIMEOUT,
    );
    await browser.waitFor(
      "Number(document.querySelector('[data-hud-stat=calls] strong')?.textContent) > 0",
      PAGE_TIMEOUT,
    );
    const calls = async () =>
      Number(
        await browser.evaluate(
          "document.querySelector('[data-hud-stat=calls] strong')?.textContent",
        ),
      );
    const selector = '[data-hud-contact-shadows]';
    assert.equal(
      await browser.evaluate(`document.querySelector('${selector}').getAttribute('aria-checked')`),
      'true',
    );
    const withShadows = await calls();
    await browser.evaluate(`document.querySelector('${selector}').click()`);
    await browser.waitFor(
      `document.querySelector('${selector}').getAttribute('aria-checked') === 'false'`,
      PAGE_TIMEOUT,
    );
    await browser.waitFor(
      `Number(document.querySelector('[data-hud-stat=calls] strong')?.textContent) < ${withShadows}`,
      10000,
    );
    const withoutShadows = await calls();
    assert.ok(withoutShadows < withShadows, `${withoutShadows} không thấp hơn ${withShadows}`);
    await browser.evaluate(`document.querySelector('${selector}').click()`);
    await browser.waitFor(
      `document.querySelector('${selector}').getAttribute('aria-checked') === 'true'`,
      PAGE_TIMEOUT,
    );
    await browser.waitFor(
      `Number(document.querySelector('[data-hud-stat=calls] strong')?.textContent) > ${withoutShadows}`,
      PAGE_TIMEOUT,
    );
    assert.ok((await calls()) > withoutShadows);
    await browser.evaluate(`document.querySelector('${selector}').click()`);
    await browser.waitFor(
      `document.querySelector('${selector}').getAttribute('aria-checked') === 'false'`,
      PAGE_TIMEOUT,
    );
    assert.equal(await chooseOption(browser, '[data-hud-quality]', 'high'), true);
    await browser.waitFor(
      "document.querySelector('#stage')?.dataset.quality === 'high'",
      PAGE_TIMEOUT,
    );
    assert.equal(
      await browser.evaluate(`document.querySelector('${selector}').getAttribute('aria-checked')`),
      'false',
    );
    assert.equal(await chooseOption(browser, '[data-hud-quality]', 'low'), true);
    await browser.waitFor(
      "document.querySelector('#stage')?.dataset.quality === 'low'",
      PAGE_TIMEOUT,
    );
    assert.equal(
      await browser.evaluate(`document.querySelector('${selector}').getAttribute('aria-checked')`),
      'false',
    );
    assert.deepEqual(consoleErrorsOf(browser.stderr), []);
  } finally {
    await browser.close();
  }
});

test('chế độ đo xuất phân vị sau 30 giây và đặt lại khi tắt bóng', async (context) => {
  if (!browserReady(context)) return;
  const browser = await launchChrome({ width: 1280, height: 720 });
  try {
    await browser.openPage(`${origin}/?quality=low&measure=1&debug`);
    await browser.waitFor(
      "document.querySelector('#stage')?.dataset.ready === 'true'",
      PAGE_TIMEOUT,
    );
    await browser.waitFor(
      "document.querySelector('[data-hud-frame-metrics]')?.textContent?.includes('p95')",
      PAGE_TIMEOUT,
    );
    const result = (await browser.evaluate(
      "document.querySelector('[data-hud-frame-metrics]').textContent",
    )) as string;
    assert.match(result, /trung vị .* ms · p95 .* ms · 30/);
    await browser.evaluate("document.querySelector('[data-hud-contact-shadows]').click()");
    await browser.waitFor(
      "document.querySelector('[data-hud-frame-metrics]')?.textContent?.includes('Đang đo')",
      PAGE_TIMEOUT,
    );
    await browser.waitFor(
      "document.querySelector('[data-hud-frame-metrics]')?.textContent?.includes('p95')",
      PAGE_TIMEOUT,
    );
    await browser.evaluate(
      "document.querySelector('#gl').dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }))",
    );
    await browser.waitFor(
      "document.querySelector('[data-hud-frame-metrics]')?.textContent?.includes('Đang đo')",
      PAGE_TIMEOUT,
    );
    assert.deepEqual(consoleErrorsOf(browser.stderr), []);
  } finally {
    await browser.close();
  }
});

test('recipe không tồn tại quay về tiệm mặc định và preset shop-neon', async (context) => {
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/?shop=not-a-recipe',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
  );
  assert.equal(page.attribute('recipe'), 'tim-neon');
  assert.equal(page.attribute('lighting'), 'shop-neon');
  assert.deepEqual(page.consoleErrors, []);
});

test('tiệm biển sâu chọn preset ánh sáng shop-dim', async (context) => {
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/?shop=bien-sau',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
  );
  assert.equal(page.attribute('ready'), 'true', JSON.stringify(page.state));
  assert.equal(page.attribute('recipe'), 'bien-sau');
  assert.equal(page.attribute('lighting'), 'shop-dim');
  assert.deepEqual(page.consoleErrors, []);
});

test('đổi tiệm cập nhật preset ánh sáng theo cả hai chiều', async (context) => {
  if (!browserReady(context)) return;
  const browser = await launchChrome({ width: 1280, height: 720 });
  try {
    await browser.openPage(`${origin}/?debug`);
    const waitForStage = async (settled: (state: StageState) => boolean) => {
      let state: StageState = {};
      const deadline = Date.now() + PAGE_TIMEOUT;
      while (Date.now() < deadline) {
        state = await browser
          .evaluate(STAGE_STATE)
          .then((json) => JSON.parse(json as string) as StageState)
          .catch(() => state);
        if (settled(state)) return state;
        await sleep(POLL_INTERVAL);
      }
      return state;
    };
    const initial = await waitForStage(
      (state) => state.ready === 'true' && Number(state.frames) >= 1,
    );
    assert.equal(initial.lighting, 'shop-neon');
    assert.equal(await chooseOption(browser, '[data-hud-shop]', 'bien-sau'), true);
    await sleep(200);
    assert.equal(
      await browser.evaluate(
        'document.activeElement?.closest("[data-hud-shop]") ? "select" : null',
      ),
      null,
    );
    const dim = await waitForStage(
      (state) => state.recipe === 'bien-sau' && state.lighting === 'shop-dim',
    );
    assert.equal(dim.ready, 'true', JSON.stringify(dim));
    assert.equal(await chooseOption(browser, '[data-hud-shop]', 'tim-neon'), true);
    const neon = await waitForStage(
      (state) => state.recipe === 'tim-neon' && state.lighting === 'shop-neon',
    );
    assert.equal(neon.ready, 'true', JSON.stringify(neon));
    assert.deepEqual(consoleErrorsOf(browser.stderr), []);
  } finally {
    await browser.close();
  }
});

test('mất ngữ cảnh WebGL rồi khôi phục thì cảnh dựng lại, không trắng màn hình', async (context) => {
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/?probe=context-loss',
    (state) =>
      state.restored === 'true' &&
      state.ready === 'true' &&
      Number(state.rebuilds) >= 2 &&
      Number(state.frames) >= 1,
  );
  assert.equal(page.attribute('restored'), 'true', JSON.stringify(page.state));
  assert.equal(page.attribute('ready'), 'true');
  assert.ok(Number(page.attribute('rebuilds')) >= 2, `rebuilds=${page.attribute('rebuilds')}`);
  assert.ok(Number(page.attribute('frames')) >= 1, `frames=${page.attribute('frames')}`);
  assert.deepEqual(page.consoleErrors, []);
});

test('đăng ký, xác minh, vào tiệm, đọc thông báo và đặt lại mật khẩu', async (context) => {
  if (!browserReady(context, false)) return;
  identityCalls.length = 0;
  const realModels = !modelsArePointers();
  const page = await renderPage(
    '/',
    (state) =>
      realModels ? state.ready === 'true' && Number(state.frames) > 0 : Boolean(state.recipe),
    async (browser) => {
      const waitFor = (expression: string) => browser.waitFor(expression);
      const dialog = `document.querySelector('dialog[open]')`;
      const title = `${dialog}?.querySelector('h1')?.textContent`;
      const accountButton = `document.querySelector('[aria-label="Tài khoản"] button[data-account-primary]:not([disabled])')`;
      const accountName = `document.querySelector('[aria-label="Tài khoản"] button:not([data-account-primary])')`;
      const signedIn = `Boolean(${accountName}) && !document.querySelector('[aria-label="Tài khoản"] [data-account-primary]')`;
      const management = `document.querySelector('dialog[open][aria-labelledby="account-management-title"]')`;
      const managementButton = (label: string) =>
        `[...(${management}?.querySelectorAll('button:not([disabled])') ?? [])].find((button) => button.textContent === ${JSON.stringify(label)})`;
      const inbox = `document.querySelector('dialog[aria-labelledby="inbox-title"][open]')`;
      const inboxButton = `document.querySelector('button[aria-label^="Thông báo"]')`;
      const inboxAction = (label: string) =>
        `[...(${inbox}?.querySelectorAll('button:not([disabled])') ?? [])].find(button => button.textContent === ${JSON.stringify(label)})`;
      const unreadCount = `${inbox}?.querySelector('[role="status"]')?.textContent`;

      async function click(query: string) {
        await waitFor(query);
        await browser.evaluate(`(${query}).click()`);
      }
      async function submit(fields: Record<string, string>) {
        for (const [name, value] of Object.entries(fields)) {
          await browser.evaluate(
            `(${dialog}.querySelector('[name="${name}"]')).value = ${JSON.stringify(value)}`,
          );
        }
        await click(`${dialog}?.querySelector('button[type="submit"]:not([disabled])')`);
      }
      async function heading(label: string) {
        await waitFor(`${title} === ${JSON.stringify(label)}`);
      }
      const email = 'player@example.test';

      await waitFor(accountButton);
      assert.equal(await browser.evaluate(`Boolean(${inboxButton})`), false);

      await click(accountButton);
      await heading('Đăng nhập');
      await waitFor(
        `[...(${dialog}?.querySelectorAll('button') ?? [])].some((button) => button.getAttribute('aria-label') === 'Tiếp tục với Google')`,
      );
      await waitFor(
        `[...(${dialog}?.querySelectorAll('button') ?? [])].some((button) => button.getAttribute('aria-label') === 'Tiếp tục với GitHub')`,
      );
      await click(`${dialog}?.querySelector('form + div button:first-child')`);
      await heading('Tạo tài khoản');
      assert.equal(
        await browser.evaluate(`Boolean(${dialog}.querySelector('[name="displayName"]'))`),
        false,
        'form đăng ký chỉ có email và mật khẩu',
      );
      const viewport = `${dialog}?.querySelector('.nv-dialog__viewport')`;
      const viewportHeight = `Math.round(${viewport}?.getBoundingClientRect().height ?? 0)`;
      await waitFor(`!${viewport}?.dataset.resizing`);
      await waitForDialogSettled(browser, viewport);
      const before = (await browser.evaluate(viewportHeight)) as number;
      assert.deepEqual(
        await browser.evaluate(
          `(({ transitionProperty, transitionDuration }) => [transitionProperty, transitionDuration])(getComputedStyle(${viewport}))`,
        ),
        ['height', '0.28s'],
        'hộp đổi cỡ theo token chuyển động panel',
      );
      await submit({ email, password: 'test-password-1' });
      await heading('Xác minh email');
      await waitFor(`${viewportHeight} > ${before} && !${viewport}?.dataset.resizing`);
      await click(`${dialog}?.querySelector('form + div button:last-child')`);
      await waitFor(`${dialog}?.querySelector('[role="status"]')`);
      const codeField = `${dialog}?.querySelector('[name="code"]')`;
      await submit({ code: '000000' });
      await waitFor(
        `${codeField}?.closest('.nv-field')?.dataset.state === 'error' && document.activeElement === ${codeField}`,
      );
      assert.equal(
        await browser.evaluate(
          `document.getElementById(${codeField}.getAttribute('aria-describedby'))?.textContent?.includes('Mã không đúng')`,
        ),
        true,
        'lỗi mã sai nằm ngay dưới ô mã và gắn với ô',
      );
      assert.equal(
        await browser.evaluate(`Boolean(${dialog}.querySelector('[role="alert"]'))`),
        false,
      );
      await submit({ code: '091234' });
      await heading('Đăng nhập');
      assert.equal(
        await browser.evaluate(`${dialog}.querySelector('[name="email"]').value`),
        email,
      );
      const passwordField = `${dialog}?.querySelector('[name="password"]')`;
      await submit({ password: 'mat-khau-sai-1' });
      await waitFor(
        `${passwordField}?.closest('.nv-field')?.dataset.state === 'error' && document.activeElement === ${passwordField}`,
      );
      assert.equal(
        await browser.evaluate(
          `document.getElementById(${passwordField}.getAttribute('aria-describedby'))?.textContent?.length > 0`,
        ),
        true,
        'lỗi mật khẩu sai nằm ngay dưới ô mật khẩu',
      );
      await submit({ password: 'test-password-1' });
      const onboarding = `document.querySelector('dialog[data-onboarding][open]')`;
      await waitFor(
        `${signedIn} && !document.querySelector('dialog[aria-labelledby="account-title"][open]') && Boolean(${onboarding})`,
      );
      const nameField = `${onboarding}?.querySelector('[data-onboarding-name]')`;
      const usernameField = `${onboarding}?.querySelector('[data-username-field]')`;
      const enterButton = `${onboarding}?.querySelector('button[type="submit"]')`;
      const preview = `${onboarding}?.querySelector('[data-onboarding-preview]')?.textContent`;
      const usernameStatus = (status: string) =>
        `${usernameField}?.dataset.usernameStatus === ${JSON.stringify(status)}`;
      async function type(field: string, value: string) {
        await browser.evaluate(`(() => {
          const input = ${field};
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
          input.dispatchEvent(new Event('input', { bubbles: true }));
        })()`);
      }
      await waitFor(`document.activeElement === ${nameField}`);
      assert.equal(await browser.evaluate(`${nameField}.value`), '', 'không lấy tên từ email');
      assert.equal(
        await browser.evaluate(`${enterButton}.disabled`),
        true,
        'chưa có tên thì chưa vào',
      );
      await type(nameField, 'Người chơi thử');
      await waitFor(
        `${usernameStatus('available')} && ${usernameField}.value === 'nguoi.choi.thu'`,
      );
      await waitFor(
        `${preview}?.includes('Người chơi thử') && ${preview}?.includes('@nguoi.choi.thu')`,
      );
      await type(nameField, '   ');
      await waitFor(`${enterButton}.disabled`);
      await type(nameField, 'Người chơi thử');
      await type(usernameField, '1ab');
      await waitFor(usernameStatus('invalid'));
      assert.equal(
        await browser.evaluate(`${enterButton}.disabled`),
        true,
        'tên sai quy tắc không gửi được',
      );
      await type(usernameField, TAKEN_USERNAME);
      await waitFor(usernameStatus('unavailable'));
      await type(usernameField, 'NguoiChoi.Thu');
      await waitFor(usernameStatus('available'));
      assert.equal(
        await browser.evaluate(`Boolean(${onboarding}.querySelector('.nv-icon-button'))`),
        false,
        'màn nhập môn không có nút đóng',
      );
      await type(nameField, 'Người chơi thử nghiệm');
      await sleep(900);
      assert.equal(
        await browser.evaluate(`${usernameField}.value`),
        'NguoiChoi.Thu',
        'đổi tên hiển thị không ghi đè username người chơi đã sửa',
      );
      await click(`${onboarding}?.querySelector('button[type="submit"]:not([disabled])')`);
      const accountBar = `document.querySelector('[aria-label="Tài khoản"]')`;
      await waitFor(
        `!${onboarding} && ${accountBar}?.querySelector('.nv-player-name__name')?.textContent === 'Người chơi thử nghiệm' && ${accountBar}?.querySelector('.nv-player-name__handle')?.textContent === '@nguoichoi.thu'`,
      );
      const renameButton = managementButton('Đổi username');
      const renameDialog = `document.querySelector('dialog[aria-labelledby="username-change-title"][open]')`;
      const renameField = `${renameDialog}?.querySelector('[data-username-field]')`;
      await click(accountName);
      await click(renameButton);
      await waitFor(
        `!${management} && Boolean(${renameField}) && document.activeElement === ${renameField}`,
      );
      await type(renameField, 'nguoichoi.moi');
      await waitFor(`${renameField}?.dataset.usernameStatus === 'available'`);
      await click(`${renameDialog}?.querySelector('button[type="submit"]:not([disabled])')`);
      await waitFor(
        `!${renameDialog} && ${accountBar}?.querySelector('.nv-player-name__handle')?.textContent === '@nguoichoi.moi'`,
      );
      await click(accountName);
      await click(renameButton);
      await waitFor(`${renameField}?.dataset.usernameStatus === 'locked'`);
      assert.equal(await browser.evaluate(`${renameField}.disabled`), true, 'đang khoá thì ô tắt');
      assert.equal(
        await browser.evaluate(`${renameDialog}.querySelector('button[type="submit"]').disabled`),
        true,
        'đang khoá thì nút lưu tắt',
      );
      assert.match(
        String(
          await browser.evaluate(
            `${renameDialog}.querySelector('[data-username-locked]')?.textContent`,
          ),
        ),
        /\d/,
        'báo ngày được đổi lại',
      );
      await click(`${renameDialog}?.querySelector('.nv-icon-button')`);
      await waitFor(`!${renameDialog}`);

      const avatarGrid = `${management}?.querySelector('.nv-item-grid')`;
      const presetItem = (id: string) => `${avatarGrid}?.querySelector('[data-item="${id}"]')`;
      const currentAvatar = `${management}?.querySelector('img.nv-avatar[data-size="lg"]')`;
      const avatarPath = `new URL(${currentAvatar}.src).pathname`;
      const avatarNotice = `${management}?.querySelector('.nv-file-picker .nv-field__message')?.textContent`;
      const pick = (name: string, type: string) =>
        browser.evaluate(`(async () => {
          const canvas = document.createElement('canvas');
          canvas.width = 48;
          canvas.height = 32;
          canvas.getContext('2d').fillRect(0, 0, 48, 32);
          const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
          const input = ${management}.querySelector('.nv-file-picker input[type="file"]');
          const files = new DataTransfer();
          files.items.add(new File([blob], ${JSON.stringify(name)}, { type: ${JSON.stringify(type)} }));
          input.files = files.files;
          input.dispatchEvent(new Event('change', { bubbles: true }));
        })()`);
      await click(accountName);
      await click(managementButton('Ảnh đại diện'));
      await waitFor(
        `${avatarGrid}?.querySelectorAll('img.nv-avatar').length === 24 && [...${avatarGrid}.querySelectorAll('img')].every((image) => image.complete && image.naturalWidth === 64)`,
      );
      assert.equal(
        await browser.evaluate(`${presetItem('preset-07')}.getAttribute('aria-checked')`),
        'true',
        'ảnh vẽ sẵn đang dùng được đánh dấu',
      );
      await click(presetItem('preset-05'));
      await waitFor(
        `${presetItem('preset-05')}?.getAttribute('aria-checked') === 'true' && ${avatarNotice} === 'Đã đổi ảnh đại diện.'`,
      );
      await waitFor(`${currentAvatar}?.src.includes('${FIXTURE_PRESETS[4]!.mediaId}/256.webp')`);
      const uploadsBefore = mediaCalls.filter((path) => path === 'avatars').length;
      await pick('anh.gif', 'image/gif');
      await waitFor(
        `${management}?.querySelector('.nv-file-picker[data-state="error"]') && ${avatarNotice} === 'Chỉ nhận ảnh PNG, JPEG hoặc WebP.'`,
      );
      assert.equal(
        mediaCalls.filter((path) => path === 'avatars').length,
        uploadsBefore,
        'ảnh sai loại bị chặn trước khi gửi',
      );
      await pick('anh.png', 'image/png');
      await waitFor(
        `${avatarNotice} === 'Đã đổi ảnh đại diện.' && ${currentAvatar}?.src.includes('/api/media-fixture/00000000-0000-4000-9000-')`,
      );
      assert.equal(
        await browser.evaluate(`${avatarGrid}.querySelector('[aria-checked="true"]')`),
        null,
        'dùng ảnh tự tải thì không ô vẽ sẵn nào được đánh dấu',
      );
      assert.match(String(await browser.evaluate(avatarPath)), /\/256\.webp$/);
      const providerButton = `[...${management}.querySelectorAll('button')].find((button) => button.textContent === 'Dùng ảnh từ Google hoặc GitHub')`;
      await click(providerButton);
      await waitFor(
        `${currentAvatar}?.src.includes('/api/media-fixture/${FIXTURE_PROVIDER_AVATAR}/') && !${providerButton}`,
      );
      await click(`${management}?.querySelector('.nv-icon-button')`);
      await waitFor(managementButton('Ảnh đại diện'));
      await click(`${management}?.querySelector('.nv-icon-button')`);
      await waitFor(`!${management}`);
      let cookies: { name: string; value: string; httpOnly: boolean; secure: boolean }[] = [];
      for (let attempt = 0; attempt < 100; attempt += 1) {
        cookies = ((await browser.send('Network.getAllCookies')) as { cookies: typeof cookies })
          .cookies;
        if (cookies.some((cookie) => cookie.value === 'browser-test-refresh-2')) break;
        await sleep(100);
      }
      assert.ok(
        cookies.some(
          (cookie) =>
            cookie.name === '__Host-nv-refresh' &&
            cookie.value === 'browser-test-refresh-2' &&
            cookie.httpOnly &&
            cookie.secure,
        ),
      );
      assert.equal(
        await browser.evaluate(`sessionStorage.getItem('netverse.identity.refresh')`),
        null,
      );
      assert.equal(await browser.evaluate(`document.cookie.includes('__Host-nv-refresh')`), false);

      await browser.send('Page.reload');
      await waitFor(`${signedIn}`);
      cookies = ((await browser.send('Network.getAllCookies')) as { cookies: typeof cookies })
        .cookies;
      assert.ok(
        cookies.some(
          (cookie) =>
            cookie.name === '__Host-nv-refresh' && cookie.value === 'browser-test-refresh-3',
        ),
      );
      await click(accountName);
      await waitFor(`${management}?.textContent.includes('GitHub')`);
      await click(`${management}?.querySelector('button[aria-label="Đóng"]')`);
      await waitFor(`!${management}`);
      await click(`document.querySelector('[data-launcher="settings"]')`);
      await click(
        `[...document.querySelectorAll('dialog[data-settings-dialog] button')].find((button) => button.textContent === 'Tài khoản')`,
      );
      await waitFor(`${management}?.textContent.includes('Đổi mật khẩu')`);
      await click(`${management}?.querySelector('button[aria-label="Đóng"]')`);
      await waitFor(`!${management}`);
      const settings = `document.querySelector('dialog[data-settings-dialog][open]')`;
      const accountSetting = `[...(${settings}?.querySelectorAll('button') ?? [])].find((button) => button.textContent?.trim() === 'Tài khoản')`;
      await browser.evaluate(
        `localStorage.setItem('netverse.settings.hud.status', JSON.stringify({ version: 1, value: 'hidden' }))`,
      );
      await browser.send('Page.reload');
      await waitFor(
        `document.querySelector('[data-zone="status"]')?.dataset.visibility === 'hidden'`,
      );
      await waitFor(`!${accountButton}`);
      await click(LAUNCHER_SETTINGS);
      await click(accountSetting);
      await waitFor(`${management}?.textContent.includes('Đổi mật khẩu')`);
      await click(`${management}?.querySelector('button[aria-label="Đóng"]')`);
      await waitFor(`!${management}`);
      await browser.evaluate(`localStorage.removeItem('netverse.settings.hud.status')`);
      await browser.send('Page.reload');
      await waitFor(`${signedIn}`);

      await waitFor(`${inboxButton}?.ariaLabel === 'Thông báo, 2 chưa đọc'`);
      await click(inboxButton);
      await waitFor(
        `${inbox}?.querySelector('[role="alert"]')?.textContent === 'Chưa tải được thông báo.'`,
      );
      await click(inboxAction('Thử lại'));
      await waitFor(
        `${inbox}?.querySelector('li h3')?.textContent === '<b>Thông báo mới nhất</b>'`,
      );
      assert.equal(
        await browser.evaluate(`${inbox}.querySelector('li strong, li b') === null`),
        true,
      );
      await click(inboxAction('Trang sau'));
      await waitFor(`${inbox}?.querySelector('li h3')?.textContent === 'Thông báo cũ 1'`);
      await click(inboxAction('Trang trước'));
      await waitFor(
        `${inbox}?.querySelector('li h3')?.textContent === '<b>Thông báo mới nhất</b>'`,
      );
      await click(inboxAction('Đánh dấu đã đọc'));
      await waitFor(
        `${unreadCount} === '1 chưa đọc' && ${inbox}?.querySelector('li')?.dataset.unread === 'false'`,
      );
      await click(inboxAction('Đọc tất cả'));
      await waitFor(
        `${unreadCount} === '0 chưa đọc' && !${inbox}?.querySelector('[data-unread="true"]')`,
      );
      deliverFixtureNotice();
      await browser.evaluate(`document.dispatchEvent(new Event('visibilitychange'))`);
      await waitFor(
        `${unreadCount} === '1 chưa đọc' && ${inbox}?.querySelector('li h3')?.textContent === 'Thông báo vừa đến'`,
      );
      await click(`${inbox}?.querySelector('button[aria-label="Đóng thông báo"]')`);
      await waitFor(`!${inbox}`);
      const signOutAction = managementButton('Đăng xuất');
      const confirmText = `${management}?.textContent.includes('Bạn sẽ cần đăng nhập lại.')`;
      await click(accountName);
      await click(signOutAction);
      await waitFor(confirmText);
      await click(managementButton('Quay lại'));
      await waitFor(`!(${confirmText}) && Boolean(${signOutAction})`);
      assert.equal(await browser.evaluate(signedIn), true, 'quay lại thì không đăng xuất');
      await click(signOutAction);
      await waitFor(confirmText);
      for (const type of ['rawKeyDown', 'keyUp']) {
        await browser.send('Input.dispatchKeyEvent', {
          type,
          key: 'Escape',
          code: 'Escape',
          windowsVirtualKeyCode: 27,
        });
      }
      await waitFor(`!(${confirmText})`);
      await sleep(600);
      assert.equal(await browser.evaluate(signedIn), true, 'Escape không đăng xuất');
      if (!(await browser.evaluate(`Boolean(${management})`))) await click(accountName);
      await click(signOutAction);
      await waitFor(confirmText);
      await click(signOutAction);
      await heading('Đăng nhập');
      await waitFor(`sessionStorage.getItem('netverse.identity.refresh') === null`);
      assert.equal(await browser.evaluate(`Boolean(${inboxButton})`), false);
      await browser.send('Page.reload');
      await waitFor(`${accountButton}?.textContent === 'Đăng nhập' && !${dialog}`);
      await click(accountButton);
      await heading('Đăng nhập');
      await click(`${dialog}?.querySelector('form + div button:last-child')`);
      await heading('Quên mật khẩu?');
      await submit({ email });
      await heading('Đặt lại mật khẩu');
      await submit({ code: '004322', password: 'test-password-2' });
      await heading('Đăng nhập');
      await submit({ password: 'test-password-2' });
      await waitFor(`${signedIn} && !${dialog}`);
      if (realModels) await waitFor(`document.querySelector('#stage')?.dataset.ready === 'true'`);
      assert.equal(await browser.evaluate('window.location.pathname'), '/');
      if (realModels) {
        const recovery = `document.querySelector('[data-webgl-recovery] [role="alert"]')`;
        await browser.evaluate(`(() => {
          const gl = document.querySelector('#gl')?.getContext('webgl2');
          window.__netverseLoseContext = gl?.getExtension('WEBGL_lose_context') ?? null;
          window.__netverseLoseContext?.loseContext();
        })()`);
        await waitFor(`Boolean(${recovery})`);
        assert.equal(
          await browser.evaluate(signedIn),
          true,
          'mất WebGL hiện lớp khôi phục và tài khoản vẫn đăng nhập',
        );
        await browser.evaluate(`window.__netverseLoseContext?.restoreContext()`);
        await waitFor(`!${recovery} && document.querySelector('#stage')?.dataset.ready === 'true'`);
      }
      setFixtureNames({ displayName: 'Tên Từ Nhà Cung Cấp', username: null });
      await browser.send('Page.reload');
      const prefilled = `document.querySelector('dialog[data-onboarding][open] [data-onboarding-name]')`;
      await waitFor(`${prefilled}?.value === 'Tên Từ Nhà Cung Cấp'`);
      await waitFor(
        `document.querySelector('dialog[data-onboarding][open] [data-username-field]')?.value === 'ten.tu.nha.cung.cap'`,
      );
    },
  );
  assert.match(page.dom, /<canvas[^>]*id="gl"/);
  for (const path of [
    'auth/register',
    'auth/resend-verification',
    'auth/verify-email',
    'auth/browser/login',
    'auth/browser/csrf',
    'auth/browser/refresh',
    'auth/browser/revoke',
    'auth/password/forgot',
    'auth/password/reset',
    'me',
    'me/username',
    `usernames/${TAKEN_USERNAME}/availability`,
    'usernames/nguoi.choi.thu/availability',
    'usernames/nguoichoi.thu/availability',
    'usernames/nguoichoi.moi/availability',
  ]) {
    assert.ok(identityCalls.includes(path), path);
  }
  assert.equal(identityCalls.filter((path) => path === 'auth/verify-email').length, 2);
  assert.equal(identityCalls.filter((path) => path === 'auth/browser/login').length, 3);
  assert.ok(identityCalls.filter((path) => path === 'auth/browser/refresh').length >= 2);
  assert.equal(identityCalls.includes('auth/refresh'), false);
});

test('không mở hộp thuê khi room session chưa khả dụng', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM === 'fake') {
    context.skip('cần bản build production không có room giả');
    return;
  }
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      await browser.waitFor(`document.querySelector('#stage')?.dataset.roomAvailable === 'false'`);
      await walkToNearbySeat(browser);
      await pressKey(browser, 'KeyE', 'e');
      await sleep(500);
      assert.equal(
        await browser.evaluate<boolean>(
          `Boolean(document.querySelector('[data-rental-confirmation]'))`,
        ),
        false,
        'không có room session thì không được mở xác nhận thuê',
      );
    },
  );
  assert.deepEqual(page.consoleErrors, []);
});

test('bóng tiếp đất vẫn bật tắt khi nhân vật đã ngồi', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build development với room giả');
    return;
  }
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/?quality=low&debug',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      await browser.waitFor(
        "document.querySelector('#stage')?.dataset.roomAvailable === 'true'",
        PAGE_TIMEOUT,
      );
      await walkToNearbySeat(browser);
      await pressKey(browser, 'KeyE', 'e');
      await browser.waitFor(
        "document.querySelector('[data-rental-confirmation] button[type=submit]')",
        PAGE_TIMEOUT,
      );
      await browser.evaluate(
        "document.querySelector('[data-rental-confirmation] button[type=submit]').click()",
      );
      await browser.waitFor(
        "document.querySelector('#stage')?.dataset.seatReady === 'true'",
        PAGE_TIMEOUT,
      );
      await browser.waitFor(
        "Number(document.querySelector('[data-hud-stat=calls] strong')?.textContent) > 0",
        PAGE_TIMEOUT,
      );
      const withShadows = await browser.evaluate<number>(
        "Number(document.querySelector('[data-hud-stat=calls] strong')?.textContent)",
      );
      await browser.evaluate("document.querySelector('[data-hud-contact-shadows]').click()");
      await browser.waitFor(
        `Number(document.querySelector('[data-hud-stat=calls] strong')?.textContent) < ${withShadows}`,
        PAGE_TIMEOUT,
      );
      assert.equal(
        await browser.evaluate("document.querySelector('#stage')?.dataset.seatReady"),
        'true',
      );
      assert.equal(
        await browser.evaluate(
          "document.querySelector('[data-hud-contact-shadows]').getAttribute('aria-checked')",
        ),
        'false',
      );
    },
  );
  assert.deepEqual(page.consoleErrors, []);
});

test('nút tài khoản không bị desktop máy che', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build development với room giả');
    return;
  }
  if (!browserReady(context)) return;
  await renderPage(
    '/',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      await browser.waitFor(`document.querySelector('#stage')?.dataset.roomAvailable === 'true'`);
      await walkToNearbySeat(browser);
      await pressKey(browser, 'KeyE', 'e');
      await browser.waitFor(
        `document.querySelector('[data-rental-confirmation] button[type="submit"]')`,
      );
      await browser.evaluate(
        `document.querySelector('[data-rental-confirmation] button[type="submit"]').click()`,
      );
      await browser.waitFor(`document.querySelector('[data-seat-desktop]')`);
      for (const [width, height] of [
        [1280, 720],
        [390, 844],
        [844, 390],
      ] as const) {
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width,
          height,
          deviceScaleFactor: 1,
          mobile: width < 1000,
        });
        await sleep(300);
        assert.equal(
          await browser.evaluate<boolean>(`(() => {
        const button = document.querySelector('[aria-label="Tài khoản"] button');
        const rect = button?.getBoundingClientRect();
        return Boolean(rect && button?.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)));
      })()`),
          true,
          `nút tài khoản phải nhận tương tác tại ${width}×${height}`,
        );
      }
    },
  );
});

test('thuê miễn phí cần xác nhận, đồng hồ chạy và kết thúc trả máy', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build development với room giả');
    return;
  }
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      await browser.waitFor(`document.querySelector('#stage')?.dataset.roomAvailable === 'true'`);
      await walkToNearbySeat(browser);
      const capture = async (name: string) => {
        const { data } = (await browser.send('Page.captureScreenshot', {
          format: 'png',
          captureBeyondViewport: false,
        })) as { data: string };
        const directory = join(ROOT, '..', '..', '.flow', 'handoff', 'session-overlay');
        mkdirSync(directory, { recursive: true });
        writeFileSync(join(directory, `${name}.png`), Buffer.from(data, 'base64'));
      };
      const dialog = `document.querySelector('[data-rental-confirmation][role="dialog"][aria-modal="true"]')`;
      await pressKey(browser, 'KeyE', 'e');
      await sleep(500);
      assert.ok(
        await browser.evaluate<boolean>(`Boolean(${dialog})`),
        'nhấn E phải hỏi xác nhận thuê miễn phí trước khi vào trạng thái ngồi',
      );
      const dialogText = await browser.evaluate<string>(`${dialog}.textContent`);
      assert.match(dialogText, /miễn phí/i);
      await capture('01-rental-confirmation');
      await browser.evaluate(`(() => {
        [...document.querySelectorAll('button')]
          .find(button => button.textContent?.trim() === 'Hủy')?.focus();
      })()`);
      await pressKey(browser, 'Enter', 'Enter');
      await browser.waitFor(`!${dialog}`);
      assert.equal(
        await browser.evaluate<boolean>(`Boolean(${dialog})`),
        false,
        'Enter khi nút Hủy đang được focus phải huỷ xác nhận',
      );
      assert.equal(
        await browser.evaluate<boolean>(`Boolean(document.querySelector('[data-session-bar]'))`),
        false,
      );
      await pressKey(browser, 'KeyE', 'e');
      await browser.waitFor(`Boolean(${dialog})`);
      await pressKey(browser, 'Escape', 'Escape');
      await browser.waitFor(`!${dialog}`);
      await pressKey(browser, 'KeyE', 'e');
      await browser.waitFor(`Boolean(${dialog})`);
      const requestedSeat = await browser.evaluate<string>(
        `document.querySelector('#stage')?.dataset.nearbySeat ?? ''`,
      );
      assert.notEqual(requestedSeat, '');
      await walkAwayFromSeat(browser, requestedSeat);
      await browser.waitFor(`!${dialog}`);
      assert.equal(
        await browser.evaluate<boolean>(`Boolean(document.querySelector('[data-session-timer]'))`),
        false,
      );
      await walkToNearbySeat(browser);
      await pressKey(browser, 'KeyE', 'e');
      await browser.waitFor(`Boolean(${dialog})`);
      await browser.evaluate(`(() => {
        window.__rentalSubmitCount = 0;
        document.querySelector('[data-rental-confirmation] button[type="submit"]')?.focus();
        document.querySelector('[data-rental-confirmation] form')?.addEventListener('submit', () => {
          window.__rentalSubmitCount += 1;
        });
      })()`);
      await pressKey(browser, 'Enter', 'Enter');
      await browser.waitFor(`!${dialog}`);
      assert.equal(
        await browser.evaluate<number>(`window.__rentalSubmitCount`),
        1,
        'Enter trên nút Thuê phải gửi đúng một lần qua form',
      );
      await browser.waitFor(
        `document.querySelector('[data-zone="state-bar"]:not([hidden]) [data-session-bar]')`,
      );
      await browser.waitFor(`document.querySelector('[data-session-timer]')`);
      assert.equal(
        await browser.evaluate<string>(`document.querySelector('#stage')?.dataset.seatReady ?? ''`),
        'false',
      );
      assert.equal(
        await browser.evaluate<boolean>(`Boolean(document.querySelector('[data-seat-desktop]'))`),
        false,
      );
      await browser.waitFor(`document.querySelector('#stage')?.dataset.seatReady === 'true'`);
      await browser.waitFor(`document.querySelector('[data-seat-desktop]')`);
      assert.equal(
        await browser.evaluate<boolean>(`(() => {
          const button = document.querySelector('[aria-label="Tài khoản"] button');
          const rect = button?.getBoundingClientRect();
          return Boolean(rect && button?.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)));
        })()`),
        true,
        'nút tài khoản vẫn nhận được tương tác khi desktop trong game đang mở',
      );
      const desktop = await browser.evaluate<{
        seat: string;
        label: string;
        timer: string;
        timerClass: string;
        timerLive: string;
        disabledTiles: number;
        allDisabled: boolean;
      }>(`(() => {
        const panel = document.querySelector('[data-seat-desktop]');
        const timer = panel?.querySelector('[data-session-timer]');
        const tiles = [...(panel?.querySelectorAll('button[aria-disabled="true"]') ?? [])];
        return {
          seat: panel?.getAttribute('data-seat') ?? '',
          label: panel?.getAttribute('aria-label') ?? '',
          timer: timer?.textContent?.trim() ?? '',
          timerClass: timer?.className ?? '',
          timerLive: timer?.getAttribute('aria-live') ?? '',
          disabledTiles: tiles.length,
          allDisabled: tiles.every(button => button.disabled),
        };
      })()`);
      assert.match(desktop.label, /Máy/);
      assert.match(desktop.seat, /^seat-/);
      assert.ok(Number(desktop.timer.split(':').at(-1)) >= 0);
      assert.match(desktop.timerClass, /timer/);
      assert.equal(desktop.timerLive, 'polite');
      assert.equal(desktop.disabledTiles, 3);
      assert.equal(desktop.allDisabled, true);
      await pressKey(browser, 'Escape', 'Escape');
      await browser.waitFor(`document.querySelector('[data-desktop-restore]')`);
      await browser.evaluate(`document.querySelector('[data-desktop-restore]')?.click()`);
      await browser.waitFor(`document.querySelector('[data-seat-desktop]')`);
      await sleep(2200);
      const remaining = await browser.evaluate<string>(
        `document.querySelector('[data-session-timer]')?.textContent ?? ''`,
      );
      const remainingSeconds = remaining
        .split(':')
        .map(Number)
        .reduce((total, part) => total * 60 + part, 0);
      const initialSeconds = desktop.timer
        .split(':')
        .map(Number)
        .reduce((total, part) => total * 60 + part, 0);
      assert.ok(
        remainingSeconds > 0 && remainingSeconds < initialSeconds,
        `đồng hồ phải đếm ngược: ${remaining}`,
      );
      await capture('02-active-session');
      await browser.send('Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: 844,
        deviceScaleFactor: 1,
        mobile: true,
      });
      await browser.send('Emulation.setTouchEmulationEnabled', {
        enabled: true,
        maxTouchPoints: 1,
      });
      await sleep(300);
      const mobileLayout = await browser.evaluate<{
        width: number;
        height: number;
        left: number;
        right: number;
        top: number;
        bottom: number;
        buttonHeight: number;
        buttonName: string;
        pwaPresent: boolean;
        pwaOverlapArea: number;
      }>(`(() => {
        const panel = document.querySelector('[data-seat-desktop]');
        const button = panel?.querySelector('[data-end-session]');
        const bounds = panel?.getBoundingClientRect();
        const pwa = [...document.querySelectorAll('button')].find(candidate =>
          /^(Cài ứng dụng|Cập nhật ứng dụng)$/.test(candidate.textContent?.trim() ?? '')
        );
        const pwaBounds = pwa?.getBoundingClientRect();
        const overlapWidth = pwaBounds && bounds
          ? Math.max(0, Math.min(bounds.right, pwaBounds.right) - Math.max(bounds.left, pwaBounds.left))
          : 0;
        const overlapHeight = pwaBounds && bounds
          ? Math.max(0, Math.min(bounds.bottom, pwaBounds.bottom) - Math.max(bounds.top, pwaBounds.top))
          : 0;
        return {
          width: window.innerWidth,
          height: window.innerHeight,
          left: bounds?.left ?? -1,
          right: bounds?.right ?? -1,
          top: bounds?.top ?? -1,
          bottom: bounds?.bottom ?? -1,
          buttonHeight: button?.getBoundingClientRect().height ?? 0,
          buttonName: button?.textContent?.trim() ?? '',
          pwaPresent: Boolean(pwa),
          pwaOverlapArea: overlapWidth * overlapHeight,
        };
      })()`);
      assert.equal(mobileLayout.width, 390);
      assert.ok(mobileLayout.left >= 0 && mobileLayout.right <= mobileLayout.width);
      assert.ok(mobileLayout.top >= 0 && mobileLayout.bottom <= mobileLayout.height);
      assert.ok(mobileLayout.buttonHeight >= 44);
      assert.equal(mobileLayout.pwaPresent, true);
      assert.equal(mobileLayout.pwaOverlapArea, 0);
      assert.equal(
        await overlapArea(browser, SEAT_DESKTOP, STATUS_CARD),
        0,
        'bảng desktop che HUD ở khổ 390px',
      );
      await capture('04-mobile-active-session');
      await pressKey(browser, 'Escape', 'Escape');
      await browser.waitFor(`document.querySelector('[data-desktop-restore]')`);
      const minimizedBounds = await browser.evaluate<{
        insideStateBar: boolean;
        left: number;
        right: number;
        height: number;
      }>(
        `(() => {
          const restore = document.querySelector('[data-desktop-restore]');
          const bounds = restore?.getBoundingClientRect();
          return {
            insideStateBar: Boolean(restore?.closest('[data-zone="state-bar"]')),
            left: bounds?.left ?? -1,
            right: bounds?.right ?? -1,
            height: bounds?.height ?? 0,
          };
        })()`,
      );
      assert.ok(
        minimizedBounds.insideStateBar,
        'nút mở lại màn hình máy nằm trong thanh theo trạng thái',
      );
      assert.ok(minimizedBounds.left >= 0 && minimizedBounds.right <= mobileLayout.width);
      assert.ok(minimizedBounds.height >= 44);
      assert.equal(
        await overlapArea(browser, DESKTOP_RESTORE, STATUS_CARD),
        0,
        'nút mở lại che HUD ở khổ 390px',
      );
      await browser.evaluate(`document.querySelector('[data-desktop-restore]')?.click()`);
      await browser.waitFor(`document.querySelector('[data-seat-desktop]')`);
      for (const [width, height] of [
        [844, 390],
        [667, 375],
      ] as const) {
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width,
          height,
          deviceScaleFactor: 1,
          mobile: true,
        });
        await sleep(300);
        const size = `${width}×${height}`;
        const desktopBottom = await browser.evaluate<number>(
          `${SEAT_DESKTOP}?.getBoundingClientRect().bottom ?? Infinity`,
        );
        assert.ok(desktopBottom <= height, `bảng desktop tràn khỏi màn hình ở khổ ${size}`);
        assert.equal(
          await overlapArea(browser, SEAT_DESKTOP, STATUS_CARD),
          0,
          `bảng desktop che HUD ở khổ ${size}`,
        );
        assert.equal(
          await overlapArea(browser, SEAT_DESKTOP, PWA_BUTTON),
          0,
          `bảng desktop che nút ứng dụng ở khổ ${size}`,
        );
      }
      await browser.send('Emulation.clearDeviceMetricsOverride');
      await browser.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await browser.evaluate(`document.querySelector('[data-end-session]')?.click()`);
      await browser.waitFor(`document.querySelector('[data-notice="session-left"]')`);
      const endedState = await browser.evaluate<{
        stage: Record<string, string>;
        timerVisible: boolean;
      }>(`({
        stage: { ...(document.querySelector('#stage')?.dataset ?? {}) },
        timerVisible: Boolean(document.querySelector('[data-session-timer]')),
      })`);
      const endedNotice = await browser.evaluate<{
        text: string;
        top: number;
        height: number;
        width: number;
        display: string;
        visibility: string;
        opacity: string;
      }>(`(() => {
        const notice = document.querySelector('[data-notice^="session-"]');
        const bounds = notice?.getBoundingClientRect();
        const style = notice ? getComputedStyle(notice) : null;
        return {
          text: notice?.textContent ?? '',
          top: bounds?.top ?? -1,
          height: bounds?.height ?? 0,
          width: bounds?.width ?? 0,
          display: style?.display ?? 'none',
          visibility: style?.visibility ?? 'hidden',
          opacity: style?.opacity ?? '0',
        };
      })()`);
      assert.match(endedNotice.text, /đã kết thúc/i);
      assert.ok(endedNotice.top >= 0 && endedNotice.top < 100);
      assert.ok(endedNotice.width > 0 && endedNotice.height > 0);
      assert.notEqual(endedNotice.display, 'none');
      assert.equal(endedNotice.visibility, 'visible');
      assert.ok(Number(endedNotice.opacity) > 0);
      assert.equal(endedState.stage.sessionSeat, '');
      assert.equal(endedState.timerVisible, false);
      await capture('03-session-ended-notice');
      await browser.waitFor(`!document.querySelector('[data-notice^="session-"]')`, 4000);
      await capture('06-session-ended-actor-standing');
      await pressKey(browser, 'KeyE', 'e');
      await browser.waitFor(`Boolean(${dialog})`);
      await browser.evaluate(
        `([...document.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Hủy'))?.click()`,
      );
    },
  );
  assert.deepEqual(page.consoleErrors, []);
});

const CONTEXT_ZONE = `document.querySelector('[data-zone="context-action"]')`;
const RENTAL_DIALOG = `document.querySelector('[data-rental-confirmation][role="dialog"]')`;

test('đứng gần máy thấy gợi ý trong vùng gợi ý hành động, chạm vào gợi ý thì hỏi thuê, rời xa thì vùng ẩn và E không làm gì, đang gõ chữ thì E không bị bắt', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build development với room giả');
    return;
  }
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      await browser.waitFor(`document.querySelector('#stage')?.dataset.roomAvailable === 'true'`);
      await walkAwayFromSeat(browser);
      await browser.waitFor(`${CONTEXT_ZONE}.hidden`);
      await walkToNearbySeat(browser);
      await browser.waitFor(
        `!${CONTEXT_ZONE}.hidden && ${CONTEXT_ZONE}.querySelector('[data-context-action]')`,
      );
      const shown = await browser.evaluate<{
        seat: string;
        nearby: string;
        prompts: number;
        inZone: boolean;
      }>(`(() => {
        const prompts = [...document.querySelectorAll('[data-context-action]')];
        return {
          seat: prompts[0]?.getAttribute('data-seat') ?? '',
          nearby: document.querySelector('#stage')?.dataset.nearbySeat ?? '',
          prompts: prompts.length,
          inZone: prompts.every((prompt) => ${CONTEXT_ZONE}.contains(prompt)),
        };
      })()`);
      assert.deepEqual(shown, {
        seat: shown.nearby,
        nearby: shown.nearby,
        prompts: 1,
        inZone: true,
      });
      assert.match(await browser.evaluate<string>(`${CONTEXT_ZONE}.textContent`), /E/);

      await browser.evaluate(`(() => {
        const field = document.createElement('input');
        field.id = 'typing-probe';
        field.style.position = 'fixed';
        field.style.inset = '0 auto auto 0';
        document.body.append(field);
        field.focus({ preventScroll: true });
      })()`);
      await pressKey(browser, 'KeyE', 'e');
      await sleep(400);
      assert.equal(await browser.evaluate<boolean>(`Boolean(${RENTAL_DIALOG})`), false);
      await browser.evaluate(`document.querySelector('#typing-probe')?.remove()`);
      await browser.send('Page.bringToFront');
      await browser.waitFor(`document.visibilityState === 'visible'`);

      await browser.send('Emulation.setTouchEmulationEnabled', {
        enabled: true,
        maxTouchPoints: 1,
      });
      const actionButton = `${CONTEXT_ZONE}.querySelector('[data-context-action] button')`;
      await browser.waitFor(`${actionButton}?.checkVisibility()`);
      const point = await browser.evaluate<{ x: number; y: number }>(`(() => {
        const box = ${actionButton}.getBoundingClientRect();
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      })()`);
      await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await browser.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await browser.waitFor(`Boolean(${RENTAL_DIALOG})`);
      await browser.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await pressKey(browser, 'Escape', 'Escape');
      await browser.waitFor(`!${RENTAL_DIALOG}`);

      await walkAwayFromSeat(browser);
      await browser.waitFor(`${CONTEXT_ZONE}.hidden`);
      await pressKey(browser, 'KeyE', 'e');
      await sleep(400);
      assert.equal(await browser.evaluate<boolean>(`Boolean(${RENTAL_DIALOG})`), false);
    },
  );
  assert.deepEqual(page.consoleErrors, []);
});

test('hết giờ theo đồng hồ phòng thì máy trống, actor đứng dậy và báo kết thúc', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build room giả để thử hết phiên');
    return;
  }
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/?session=20',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      await browser.waitFor(`document.querySelector('#stage')?.dataset.roomAvailable === 'true'`);
      await walkToNearbySeat(browser);
      const dialog = `document.querySelector('[data-rental-confirmation][role="dialog"][aria-modal="true"]')`;
      await pressKey(browser, 'KeyE', 'e');
      await browser.waitFor(`Boolean(${dialog})`);
      await browser.evaluate(
        `([...document.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Thuê miễn phí'))?.click()`,
      );
      await browser.waitFor(`document.querySelector('#stage')?.dataset.sessionSeat`);
      await browser.waitFor(`document.querySelector('#stage')?.dataset.seatReady === 'true'`);
      await browser.waitFor(`document.querySelector('[data-session-timer]')`);
      assert.equal(
        await browser.evaluate<boolean>(
          `Boolean(document.querySelector('[data-notice^="session-"]'))`,
        ),
        false,
      );
      assert.match(
        await browser.evaluate<string>(
          `document.querySelector('[data-session-timer]')?.className ?? ''`,
        ),
        /timerWarning/,
      );
      await browser.waitFor(`document.querySelector('[data-notice^="session-"]')`, 25000);
      const result = await browser.evaluate<{
        seat: string;
        notice: string;
        timerVisible: boolean;
        desktopVisible: boolean;
      }>(`(() => ({
        seat: document.querySelector('#stage')?.dataset.sessionSeat ?? '',
        notice: document.querySelector('[data-notice^="session-"]')?.textContent?.trim() ?? '',
        timerVisible: Boolean(document.querySelector('[data-session-timer]')),
        desktopVisible: Boolean(document.querySelector('[data-seat-desktop]')),
      }))()`);
      assert.equal(result.seat, '');
      assert.match(result.notice, /hết giờ/i);
      assert.equal(result.timerVisible, false);
      assert.equal(result.desktopVisible, false);
      await sleep(1800);
      const { data } = (await browser.send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: false,
      })) as { data: string };
      const directory = join(ROOT, '..', '..', '.flow', 'handoff', 'session-overlay');
      mkdirSync(directory, { recursive: true });
      writeFileSync(join(directory, '05-session-expired.png'), Buffer.from(data, 'base64'));
      await sleep(1400);
      assert.equal(
        await browser.evaluate<boolean>(
          `Boolean(document.querySelector('[data-notice^="session-"]'))`,
        ),
        false,
      );
    },
  );
  assert.deepEqual(page.consoleErrors, []);
});

test('bản PWA cài được, cập nhật theo yêu cầu và báo mất kết nối', async (context) => {
  if (!browserReady(context, false)) return;
  await renderPage(
    '/',
    (state) => Boolean(state.recipe),
    async (browser) => {
      await browser.waitFor('navigator.serviceWorker.controller?.state === "activated"');
      const installability = (await browser.send('Page.getInstallabilityErrors')) as {
        installabilityErrors: unknown[];
      };
      assert.deepEqual(installability.installabilityErrors, []);

      const manifestUrl = await browser.evaluate<string>(
        `document.querySelector('link[rel="manifest"]').href`,
      );
      const manifestResponse = await fetch(manifestUrl);
      assert.equal(manifestResponse.headers.get('Content-Type'), 'application/json');
      const manifest = await manifestResponse.json();
      assert.equal(manifest.start_url, '/');
      assert.equal(manifest.display, 'standalone');
      assert.ok(
        await browser.evaluate(
          `document.querySelector('link[rel="apple-touch-icon"]').href.endsWith('/apple-touch-icon.png')`,
        ),
      );

      const probe = `fetch('/api/pwa-test').then(response => response.text())`;
      assert.equal(await browser.evaluate(probe), '1');
      assert.equal(await browser.evaluate(probe), '2');
      assert.deepEqual(await browser.evaluate('caches.keys()'), []);

      await browser.evaluate('window.__pwaTestPage = true');
      workerRevision += 1;
      await browser.evaluate(
        'navigator.serviceWorker.ready.then(registration => registration.update())',
      );
      const updateButton = `[...document.querySelectorAll('button')].find(button => button.textContent === 'Cập nhật ứng dụng')`;
      await browser.waitFor(updateButton);
      assert.equal(await browser.evaluate('window.__pwaTestPage'), true);
      for (const [width, height] of [
        [390, 844],
        [844, 390],
        [1100, 700],
      ] as const) {
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width,
          height,
          deviceScaleFactor: 1,
          mobile: true,
        });
        await sleep(300);
        assert.equal(
          await overlapArea(
            browser,
            `document.querySelector('[data-notice="app-update"]')`,
            STATUS_CARD,
          ),
          0,
          `thông báo che HUD ở khổ ${width}×${height}`,
        );
      }
      await browser.send('Emulation.clearDeviceMetricsOverride');
      assert.equal(
        await browser.evaluate(
          'navigator.serviceWorker.ready.then(registration => registration.waiting?.state)',
        ),
        'installed',
      );
      await browser.evaluate(`${updateButton}.click()`);
      await browser.waitFor(
        `!window.__pwaTestPage && navigator.serviceWorker.controller?.state === 'activated' && document.querySelector('#stage')`,
      );
      await browser.waitFor(`!(${updateButton})`);

      disconnectHome = true;
      try {
        await browser.send('Page.reload');
        await browser.waitFor(`document.querySelector('h1')?.textContent === 'Mất kết nối'`);
      } finally {
        disconnectHome = false;
      }
      await browser.evaluate(`document.querySelector('main a').click()`);
      await browser.waitFor(`document.querySelector('#stage')`);
    },
  );
});

type ZoneBox = { zone: string; left: number; top: number; right: number; bottom: number };

const HUD_SHOTS = join(ROOT, '..', '..', '.flow', 'handoff', 'hud-zones');
const HUD_SIZES = [
  { name: '1440x900', width: 1440, height: 900, mobile: false },
  { name: '390x844', width: 390, height: 844, mobile: true },
] as const;
const RENTAL_SUBMIT = `document.querySelector('[data-rental-confirmation] button[type="submit"]')`;

async function shownZones(browser: BrowserSession) {
  return browser.evaluate<{ mode: PlayerMode; action: boolean; zones: ZoneBox[] }>(`(() => ({
    mode: document.querySelector('[data-player-mode]')?.dataset.playerMode ?? '',
    action: Boolean(document.querySelector('[data-context-action]')),
    zones: [...document.querySelectorAll('[data-zone]')]
      .filter((zone) => !zone.hidden)
      .map((zone) => {
        const box = zone.getBoundingClientRect();
        return { zone: zone.dataset.zone, left: box.left, top: box.top, right: box.right, bottom: box.bottom };
      }),
  }))()`);
}

function assertZonesApart(
  layout: { mode: PlayerMode; action: boolean; zones: ZoneBox[] },
  width: number,
  height: number,
  label: string,
) {
  const expected = HUD_ZONE_NAMES.filter(
    (zone) => zoneStates(layout.mode, { action: layout.action })[zone] !== 'hidden',
  );
  assert.deepEqual(
    layout.zones.map((box) => box.zone).sort(),
    [...expected].sort(),
    `${label}: vùng hiện phải khớp bảng trạng thái ${layout.mode}`,
  );
  for (const box of layout.zones) {
    assert.ok(
      box.left >= 0 && box.top >= 0 && box.right <= width && box.bottom <= height,
      `${label}: vùng ${box.zone} ra ngoài màn hình ${JSON.stringify(box)}`,
    );
  }
  for (const [index, first] of layout.zones.entries()) {
    for (const second of layout.zones.slice(index + 1)) {
      const overlap =
        Math.max(0, Math.min(first.right, second.right) - Math.max(first.left, second.left)) *
        Math.max(0, Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top));
      assert.equal(overlap, 0, `${label}: vùng ${first.zone} đè lên ${second.zone}`);
    }
  }
}

function zoneOf(layout: { zones: ZoneBox[] }, zone: string) {
  const box = layout.zones.find((candidate) => candidate.zone === zone);
  assert.ok(box, `thiếu vùng ${zone}`);
  return box;
}

async function captureHud(browser: BrowserSession, name: string) {
  const { data } = (await browser.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  })) as { data: string };
  mkdirSync(HUD_SHOTS, { recursive: true });
  writeFileSync(join(HUD_SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
}

async function rentNearbySeat(browser: BrowserSession) {
  await browser.waitFor(
    `document.querySelector('#stage')?.dataset.roomAvailable === 'true'`,
    PAGE_TIMEOUT,
  );
  await walkToNearbySeat(browser);
  await pressKey(browser, 'KeyE', 'e');
  await browser.waitFor(RENTAL_SUBMIT);
  await browser.evaluate(`${RENTAL_SUBMIT}.click()`);
  await browser.waitFor(`document.querySelector('[data-seat-desktop]')`, PAGE_TIMEOUT);
}

for (const size of HUD_SIZES) {
  test(`HUD nằm đúng vùng theo bảng trạng thái, không vùng nào đè nhau ở ${size.name}`, async (context) => {
    if (!browserReady(context)) return;
    const build = process.env.NEXT_PUBLIC_ROOM === 'fake' ? 'fake' : 'normal';
    const page = await renderPage(
      '/',
      (state) => state.ready === 'true' && Number(state.frames) >= 1,
      async (browser) => {
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width: size.width,
          height: size.height,
          deviceScaleFactor: 1,
          mobile: size.mobile,
        });
        await sleep(400);
        const walking = await shownZones(browser);
        assert.equal(walking.mode, 'walking');
        assertZonesApart(walking, size.width, size.height, `${size.name} đi bộ`);
        await captureHud(browser, `${build}-${size.name}-walking`);
        if (build !== 'fake') return;

        await browser.send('Emulation.clearDeviceMetricsOverride');
        await walkToNearbySeat(browser);
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width: size.width,
          height: size.height,
          deviceScaleFactor: 1,
          mobile: size.mobile,
        });
        await browser.waitFor(`Boolean(document.querySelector('[data-context-action]'))`);
        await sleep(400);
        const nearSeat = await shownZones(browser);
        assert.equal(nearSeat.action, true);
        assertZonesApart(nearSeat, size.width, size.height, `${size.name} đứng gần máy`);
        await captureHud(browser, `${build}-${size.name}-near-seat`);

        const actionZone = `document.querySelector('[data-zone="context-action"]')`;
        const actionControl = `document.querySelector('[data-hud-control="context-action"]')`;
        await clickLikePlayer(browser, actionControl);
        await browser.waitFor(`${actionZone}?.dataset.state === 'compact'`);
        await clickLikePlayer(browser, actionControl);
        await browser.waitFor(`${actionZone}?.dataset.state === 'expanded'`);
        await clickLikePlayer(browser, HIDE_HUD);
        await browser.waitFor(`${HUD_VISIBILITY}?.dataset.hudHidden === 'true'`);
        const hiddenNearSeat = await shownZones(browser);
        assert.deepEqual(
          hiddenNearSeat.zones.map(({ zone }) => zone),
          ['context-action'],
        );
        assert.equal(hiddenNearSeat.action, true);
        assert.equal(await browser.evaluate<string>(`${actionZone}?.dataset.state`), 'compact');
        await captureHud(browser, `${build}-${size.name}-visibility-near-seat`);
        await clickLikePlayer(browser, `document.querySelector('#stage canvas')`);
        await browser.waitFor(`${HUD_VISIBILITY}?.dataset.hudHidden === 'false'`);

        await browser.send('Emulation.clearDeviceMetricsOverride');
        await rentNearbySeat(browser);
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width: size.width,
          height: size.height,
          deviceScaleFactor: 1,
          mobile: size.mobile,
        });
        await sleep(400);
        const seated = await shownZones(browser);
        assert.equal(seated.mode, 'seated');
        assertZonesApart(seated, size.width, size.height, `${size.name} ngồi máy`);
        await captureHud(browser, `${build}-${size.name}-seated-screen`);

        await browser.evaluate(`document.querySelector('[data-desktop-minimize]').click()`);
        await browser.waitFor(`document.querySelector('[data-session-bar]')`);
        await sleep(200);
        const renting = await shownZones(browser);
        assertZonesApart(renting, size.width, size.height, `${size.name} thanh giờ thuê`);
        assert.ok(
          await browser.evaluate<boolean>(
            `Boolean(document.querySelector('[data-zone="state-bar"] [data-session-bar] [data-session-timer]'))`,
          ),
          'thanh theo trạng thái hiện giờ thuê còn lại',
        );
        await captureHud(browser, `${build}-${size.name}-seated-bar`);

        await browser.evaluate(`${HIDE_HUD}.click()`);
        await browser.waitFor(`${HUD_VISIBILITY}?.dataset.hudHidden === 'true'`);
        const hidden = await shownZones(browser);
        assert.deepEqual(
          hidden.zones.map(({ zone }) => zone),
          ['state-bar'],
        );
        assert.ok(
          await browser.evaluate<boolean>(
            `Boolean(document.querySelector('[data-zone="state-bar"] [data-session-timer]'))`,
          ),
          'ẩn toàn bộ vẫn giữ giờ thuê còn lại',
        );
        await captureHud(browser, `${build}-${size.name}-visibility-renting`);
        await clickLikePlayer(browser, `document.querySelector('#stage canvas')`);
        await browser.waitFor(`${HUD_VISIBILITY}?.dataset.hudHidden === 'false'`);
        await browser.evaluate(`document.querySelector('[data-end-session]').click()`);
        await browser.waitFor(`document.querySelector('[data-notice="session-left"]')`);
        await sleep(400);
        const noticed = await shownZones(browser);
        assert.equal(noticed.mode, 'walking');
        assertZonesApart(noticed, size.width, size.height, `${size.name} có thông báo`);
        const notices = zoneOf(noticed, 'notices');
        assert.ok(
          await browser.evaluate<boolean>(
            `Boolean(document.querySelector('[data-zone="notices"] [data-notice="session-left"]'))`,
          ),
          'thông báo nằm trong vùng notices',
        );
        if (size.mobile) {
          assert.ok(
            notices.top >= zoneOf(noticed, 'status').bottom,
            'thông báo nằm dưới thẻ trạng thái',
          );
        } else {
          assert.ok(
            notices.top >= zoneOf(noticed, 'launcher').bottom,
            'thông báo nằm dưới thanh ứng dụng',
          );
        }
        await captureHud(browser, `${build}-${size.name}-notice`);
      },
    );
    assert.deepEqual(page.consoleErrors, []);
  });
}

const NOTICE_ITEMS = `[...document.querySelectorAll('[data-zone="notices"]:not([hidden]) [data-notice]')]`;
const DROP_NEXT_SEAT_REQUEST = `(() => {
  const stringify = JSON.stringify;
  JSON.stringify = function (value, ...args) {
    if (value?.kind === 'seat.request') {
      JSON.stringify = stringify;
      return stringify({ kind: 'move', sequence: 0, position: { x: 0, y: 0, z: 0 }, yaw: 0 });
    }
    return stringify(value, ...args);
  };
})()`;

type NoticeLayout = {
  notices: (ZoneBox & { name: string })[];
  covered: { notice: string; element: string; text: string }[];
};

async function noticeLayout(browser: BrowserSession) {
  return browser.evaluate<NoticeLayout>(`(() => {
    const box = (element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const shown = (element) => {
      const { width, height } = element.getBoundingClientRect();
      return width > 0 && height > 0 && getComputedStyle(element).visibility !== 'hidden';
    };
    const hasText = (element) =>
      [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim());
    const notices = ${NOTICE_ITEMS}.map((item) => ({ zone: 'notices', name: item.dataset.notice, ...box(item) }));
    const hud = [...document.querySelectorAll('[data-zone]:not([hidden]) *')]
      .filter((element) => !element.closest('.nv-toast-stack'))
      .filter((element) => element.matches('button, a, input, select, textarea') || hasText(element))
      .filter(shown);
    const covered = [];
    for (const notice of notices) {
      for (const element of hud) {
        const other = box(element);
        const overlap =
          Math.max(0, Math.min(notice.right, other.right) - Math.max(notice.left, other.left)) *
          Math.max(0, Math.min(notice.bottom, other.bottom) - Math.max(notice.top, other.top));
        if (overlap > 0) {
          covered.push({ notice: notice.name, element: element.outerHTML.slice(0, 80), text: element.textContent.trim().slice(0, 40) });
        }
      }
    }
    return { notices, covered };
  })()`);
}

for (const size of HUD_SIZES) {
  test(`ba thông báo cùng lúc không che nút hay chữ nào của HUD ở ${size.name}`, async (context) => {
    if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
      context.skip('cần bản build room giả để bỏ phản hồi yêu cầu thuê máy');
      return;
    }
    if (!browserReady(context)) return;
    const page = await renderPage(
      '/',
      (state) => state.ready === 'true' && state.roomAvailable === 'true',
      async (browser) => {
        await browser.waitFor('navigator.serviceWorker.controller?.state === "activated"');
        workerRevision += 1;
        await browser.evaluate(
          'navigator.serviceWorker.ready.then(registration => registration.update())',
        );
        await browser.waitFor(`document.querySelector('[data-notice="app-update"]')`, 20_000);

        await walkToNearbySeat(browser);
        await pressKey(browser, 'KeyE', 'e');
        await browser.waitFor(RENTAL_SUBMIT);
        await browser.evaluate(DROP_NEXT_SEAT_REQUEST);
        await browser.evaluate(`${RENTAL_SUBMIT}.click()`);
        await browser.waitFor(`document.querySelector('[data-notice="seat-timeout"]')`, 20_000);

        await rentNearbySeat(browser);
        await browser.evaluate(`document.querySelector('[data-end-session]').click()`);
        await browser.waitFor(`${NOTICE_ITEMS}.length === 3`);

        await browser.send('Emulation.setDeviceMetricsOverride', {
          width: size.width,
          height: size.height,
          deviceScaleFactor: 1,
          mobile: size.mobile,
        });
        await sleep(400);
        const layout = await noticeLayout(browser);
        assert.deepEqual(layout.notices.map(({ name }) => name).sort(), [
          'app-update',
          'seat-timeout',
          'session-left',
        ]);
        for (const notice of layout.notices) {
          assert.ok(
            notice.left >= 0 &&
              notice.top >= 0 &&
              notice.right <= size.width &&
              notice.bottom <= size.height,
            `${size.name}: thông báo ${notice.name} ra ngoài màn hình ${JSON.stringify(notice)}`,
          );
        }
        assert.deepEqual(layout.covered, [], `${size.name}: thông báo che phần tử HUD`);
        const zones = await shownZones(browser);
        assertZonesApart(zones, size.width, size.height, `${size.name} ba thông báo`);
        const notices = zoneOf(zones, 'notices');
        if (size.mobile) {
          assert.ok(
            notices.top >= zoneOf(zones, 'status').bottom,
            'thông báo nằm dưới thẻ trạng thái',
          );
        } else {
          const launcher = zoneOf(zones, 'launcher');
          assert.ok(notices.top >= launcher.bottom, 'thông báo nằm dưới thanh ứng dụng');
          assert.ok(notices.left >= size.width / 2, 'thông báo nằm ở nửa phải màn hình');
          assert.ok(
            Math.abs(notices.right - launcher.right) <= 1,
            'thông báo thẳng mép phải với thanh ứng dụng',
          );
        }
        await captureHud(browser, `fake-${size.name}-three-notices`);
      },
    );
    assert.deepEqual(page.consoleErrors, []);
  });
}

test('Esc đóng lớp nổi trên cùng trước, rồi tới thanh theo trạng thái; ô chọn đang giữ phím thì không bắt', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build room giả để có thanh theo trạng thái');
    return;
  }
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/?debug',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      const screenOpen = `Boolean(document.querySelector('[data-seat-desktop]'))`;
      const dialog = `document.querySelector('dialog[open]')`;
      await rentNearbySeat(browser);

      await browser.evaluate(`document.querySelector('[data-hud-shop] [role="combobox"]').focus()`);
      await pressKey(browser, 'Escape', 'Escape');
      await sleep(300);
      assert.equal(
        await browser.evaluate<boolean>(screenOpen),
        true,
        'Esc trên ô chọn không thu màn hình máy',
      );
      await browser.evaluate(`document.activeElement?.blur()`);

      await browser.evaluate(`document.querySelector('[aria-label="Tài khoản"] button').click()`);
      await browser.waitFor(dialog);
      await browser.evaluate(`${dialog}.querySelector('[name="email"]').focus()`);
      await pressKey(browser, 'Escape', 'Escape');
      await browser.waitFor(`!${dialog}`);
      assert.equal(
        await browser.evaluate<boolean>(screenOpen),
        true,
        'Esc đầu tiên chỉ đóng hộp thoại đang mở, màn hình máy vẫn mở',
      );

      await pressKey(browser, 'Escape', 'Escape');
      await browser.waitFor(`document.querySelector('[data-session-bar] [data-desktop-restore]')`);
      assert.equal(await browser.evaluate<boolean>(screenOpen), false);
      await pressKey(browser, 'Escape', 'Escape');
      await sleep(300);
      assert.equal(
        await browser.evaluate<boolean>(`Boolean(document.querySelector('[data-session-bar]'))`),
        true,
        'Esc khi màn hình máy đã thu không kết thúc phiên',
      );
      assert.notEqual(
        await browser.evaluate<string>(
          `document.querySelector('#stage')?.dataset.sessionSeat ?? ''`,
        ),
        '',
      );
      await browser.evaluate(`document.querySelector('[data-desktop-restore]').click()`);
      await browser.waitFor(screenOpen);
    },
  );
  assert.deepEqual(page.consoleErrors, []);
});

const SETTINGS_SHOTS =
  process.env.SETTINGS_SHOTS ?? join(ROOT, '..', '..', '.flow', 'handoff', 'settings-dialog');
const SETTINGS_DIALOG = `document.querySelector('dialog[data-settings-dialog]')`;
const CONFIRM_DIALOG = `document.querySelector('dialog[data-settings-confirm]')`;
const QUALITY_ROW = `document.querySelector('[data-setting="graphics.quality"]')`;
const RESET_BUTTON = `document.querySelector('[data-settings-reset="graphics"]')`;
const UNDO_BUTTON = `document.querySelector('[data-settings-undo]')`;

async function waitForDialogSettled(browser: BrowserSession, element: string) {
  await browser.waitFor(`(() => {
    const dialog = (${element})?.closest('dialog');
    if (!dialog) return true;
    const surface = dialog.querySelector(':scope > .nv-dialog');
    const viewport = surface?.querySelector(':scope > .nv-dialog__viewport');
    const content = viewport?.querySelector(':scope > .nv-dialog__content');
    const measured = parseFloat(viewport?.style.getPropertyValue('--nv-dialog-height') ?? '');
    if (content && Math.abs(measured - content.getBoundingClientRect().height) > 0.5) return false;
    const moving = [dialog, surface, viewport];
    return moving.every((node) => !node || node.getAnimations().every((animation) => animation.playState === 'finished'));
  })()`);
}

async function clickLikePlayer(browser: BrowserSession, element: string) {
  await waitForDialogSettled(browser, element);
  const point = await browser.evaluate<{ x: number; y: number }>(`(async () => {
    const centre = () => {
      const bounds = (${element}).getBoundingClientRect();
      return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
    };
    const frame = () => new Promise((done) => requestAnimationFrame(() => done()));
    let before = centre();
    for (let attempt = 0; attempt < 60; attempt += 1) {
      await frame();
      await frame();
      const after = centre();
      if (after.x === before.x && after.y === before.y) return after;
      before = after;
    }
    return before;
  })()`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await browser.send('Input.dispatchMouseEvent', {
      type,
      x: point.x,
      y: point.y,
      button: 'left',
      clickCount: 1,
    });
  }
}

async function activateKey(browser: BrowserSession, key: 'Enter' | ' ') {
  const code = key === 'Enter' ? 'Enter' : 'Space';
  const keyCode = key === 'Enter' ? 13 : 32;
  const text = key === 'Enter' ? '\r' : ' ';
  await browser.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key,
    code,
    text,
    windowsVirtualKeyCode: keyCode,
    nativeVirtualKeyCode: keyCode,
  });
  await browser.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key,
    code,
    windowsVirtualKeyCode: keyCode,
    nativeVirtualKeyCode: keyCode,
  });
}

async function captureSettings(browser: BrowserSession, name: string) {
  const { data } = (await browser.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  })) as { data: string };
  mkdirSync(SETTINGS_SHOTS, { recursive: true });
  writeFileSync(join(SETTINGS_SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
}

const LAUNCHER_SETTINGS = `document.querySelector('[data-launcher="settings"]')`;
const LAUNCHER_MENU = `document.querySelector('[data-launcher="menu"]')`;
const HUD_VISIBILITY = `document.querySelector('[data-hud-hidden]')`;
const STATUS_VISIBILITY = `document.querySelector('[data-zone="status"]')`;
const COMPACT_STATUS = `document.querySelector('[data-compact-status]')`;
const HIDE_HUD = `document.querySelector('[data-hide-hud]')`;

async function openSettings(browser: BrowserSession) {
  if (await browser.evaluate<boolean>(`Boolean(${LAUNCHER_MENU}) && !${LAUNCHER_SETTINGS}`)) {
    await clickLikePlayer(browser, LAUNCHER_MENU);
    await browser.waitFor(LAUNCHER_SETTINGS);
  }
  await clickLikePlayer(browser, LAUNCHER_SETTINGS);
  await browser.waitFor(`${SETTINGS_DIALOG}?.open && ${QUALITY_ROW}`);
  await sleep(200);
}

async function pickQuality(browser: BrowserSession, label: string) {
  await browser.evaluate(
    `[...${QUALITY_ROW}.querySelectorAll('button')].find((item) => item.textContent.trim() === ${JSON.stringify(label)}).click()`,
  );
}

async function checkedQuality(browser: BrowserSession) {
  return browser.evaluate<string>(
    `[...${QUALITY_ROW}.querySelectorAll('button')].find((item) => item.getAttribute('aria-checked') === 'true' || item.dataset.state === 'on')?.textContent.trim() ?? ''`,
  );
}

async function resetState(browser: BrowserSession) {
  return browser.evaluate<{ disabled: boolean; text: string }>(`(() => {
    const button = ${RESET_BUTTON};
    return { disabled: Boolean(button?.disabled), text: button?.textContent.trim() ?? '' };
  })()`);
}

async function settingsLayout(browser: BrowserSession) {
  await waitForDialogSettled(browser, SETTINGS_DIALOG);
  return browser.evaluate<{
    width: number;
    height: number;
    panel: { left: number; right: number; top: number; bottom: number };
    orientation: string;
    scrollsSideways: boolean;
    locked: string[];
    pageOverflow: boolean;
  }>(`(() => {
    const panel = ${SETTINGS_DIALOG}.querySelector('.nv-dialog').getBoundingClientRect();
    const list = ${SETTINGS_DIALOG}.querySelector('[role="tablist"]');
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      panel: { left: panel.left, right: panel.right, top: panel.top, bottom: panel.bottom },
      orientation: list.getAttribute('aria-orientation') ?? '',
      scrollsSideways: list.scrollWidth > list.clientWidth,
      locked: [...list.querySelectorAll('[role="tab"][disabled], [role="tab"][data-disabled]')].map((tab) => tab.textContent.trim()),
      pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  })()`);
}

function assertSettingsFits(
  layout: Awaited<ReturnType<typeof settingsLayout>>,
  mobile: boolean,
  where: string,
  { resized = false } = {},
) {
  const { panel, width, height } = layout;
  assert.equal(layout.pageOverflow, false, `trang tràn ngang ở ${where}`);
  if (mobile) {
    assert.ok(panel.left <= 1 && panel.top <= 1, `bảng Cài đặt chưa phủ góc trên ở ${where}`);
    assert.ok(
      panel.right >= width - 1 && panel.bottom >= height - 1,
      `bảng Cài đặt chưa phủ toàn màn ở ${where}: ${JSON.stringify(panel)}`,
    );
    if (!resized) {
      assert.equal(layout.orientation, 'horizontal', `nhóm chưa thành hàng ngang ở ${where}`);
    }
    assert.equal(layout.scrollsSideways, true, `hàng nhóm không cuộn ngang ở ${where}`);
    return;
  }
  assert.ok(panel.right - panel.left < width, `bảng Cài đặt phủ hết bề ngang ở ${where}`);
  assert.ok(
    Math.abs(panel.left - (width - panel.right)) <= 2,
    `bảng Cài đặt lệch ngang ở ${where}: ${JSON.stringify(panel)}`,
  );
  assert.ok(
    Math.abs(panel.top - (height - panel.bottom)) <= 2,
    `bảng Cài đặt lệch dọc ở ${where}: ${JSON.stringify(panel)}`,
  );
  if (!resized) assert.equal(layout.orientation, 'vertical', `cột nhóm chưa dọc ở ${where}`);
}

test('HUD lưu trạng thái từng vùng, kéo camera không hiện lại HUD và chạm thì hiện', async (context) => {
  if (!browserReady(context)) return;
  const browser = (await launchChrome({ width: 1280, height: 720 })) as BrowserSession;
  const ready = `document.querySelector('#stage')?.dataset.ready === 'true'`;
  const statusControl = `document.querySelector('[data-hud-control="status"]')`;
  const isCompactClock = `/^\\d{1,2}:\\d{2}/.test(${COMPACT_STATUS}?.textContent.trim())`;
  try {
    await browser.openPage(origin);
    await browser.waitFor(ready, PAGE_TIMEOUT);
    await clickLikePlayer(browser, statusControl);
    await browser.waitFor(isCompactClock);
    await clickLikePlayer(browser, COMPACT_STATUS);
    await browser.waitFor(`document.querySelector('[data-status-card]')`);
    await clickLikePlayer(browser, statusControl);
    await browser.waitFor(COMPACT_STATUS);
    await clickLikePlayer(browser, statusControl);
    await browser.waitFor(`${STATUS_VISIBILITY}?.dataset.visibility === 'hidden'`);
    assert.equal(await browser.evaluate<boolean>(`Boolean(${COMPACT_STATUS})`), false);
    await browser.openPage(origin);
    await browser.waitFor(ready, PAGE_TIMEOUT);
    await browser.waitFor(`${STATUS_VISIBILITY}?.dataset.visibility === 'hidden'`);
    await clickLikePlayer(browser, statusControl);
    await browser.waitFor(`document.querySelector('[data-status-card]')`);
    await clickLikePlayer(browser, statusControl);
    await browser.waitFor(COMPACT_STATUS);

    await clickLikePlayer(browser, HIDE_HUD);
    await browser.waitFor(`${HUD_VISIBILITY}?.dataset.hudHidden === 'true'`);
    assert.deepEqual((await shownZones(browser)).zones, []);
    const x = 640;
    const y = 240;
    await browser.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    await browser.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: x + 64,
      y,
      buttons: 1,
    });
    await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 1 });
    await browser.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: 'left',
      clickCount: 1,
    });
    assert.equal(await browser.evaluate<string>(`${HUD_VISIBILITY}?.dataset.hudHidden`), 'true');
    await browser.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    await browser.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: 'left',
      clickCount: 1,
    });
    await browser.waitFor(`${HUD_VISIBILITY}?.dataset.hudHidden === 'false' && ${COMPACT_STATUS}`);
    assert.deepEqual(consoleErrorsOf(browser.stderr), []);
  } finally {
    await browser.close();
  }
});

test('HUD ở 390 × 844 mở Cài đặt từ thanh gọn và hoàn tác khôi phục Giao diện', async (context) => {
  if (!browserReady(context)) return;
  const browser = (await launchChrome({ width: 390, height: 844 })) as BrowserSession;
  try {
    await browser.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await browser.openPage(origin);
    await browser.waitFor(
      `document.querySelector('#stage')?.dataset.ready === 'true'`,
      PAGE_TIMEOUT,
    );
    await browser.waitFor(LAUNCHER_MENU);
    assert.equal(await browser.evaluate<boolean>(`Boolean(${LAUNCHER_SETTINGS})`), false);
    await captureHud(browser, 'visibility-390x844-first-visit');

    await openSettings(browser);
    await clickLikePlayer(
      browser,
      `[...${SETTINGS_DIALOG}.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent.trim() === 'Giao diện')`,
    );
    const statusSetting = `document.querySelector('[data-setting="hud.status"]')`;
    await browser.waitFor(statusSetting);
    assert.equal(
      await browser.evaluate<number>(
        `${SETTINGS_DIALOG}.querySelectorAll('[data-setting^="hud."]').length`,
      ),
      5,
    );
    await clickLikePlayer(
      browser,
      `[...${statusSetting}.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Thu gọn')`,
    );
    await browser.waitFor(COMPACT_STATUS);

    const reset = `document.querySelector('[data-settings-reset="interface"]')`;
    await browser.evaluate(`${reset}.scrollIntoView({ block: 'center' })`);
    await clickLikePlayer(browser, reset);
    await browser.waitFor(`${CONFIRM_DIALOG}?.open`);
    const changes = await browser.evaluate<string[]>(
      `[...${CONFIRM_DIALOG}.querySelectorAll('tbody td')].map((cell) => cell.textContent.trim())`,
    );
    assert.deepEqual(changes, ['Thẻ trạng thái', 'Thu gọn', 'Mở rộng']);
    await captureHud(browser, 'visibility-390x844-reset');
    await clickLikePlayer(
      browser,
      `${CONFIRM_DIALOG}.querySelector('[data-settings-confirm-reset]')`,
    );
    await browser.waitFor(`${UNDO_BUTTON} && !${COMPACT_STATUS}`);
    await clickLikePlayer(browser, UNDO_BUTTON);
    await browser.waitFor(COMPACT_STATUS);

    const launcherSetting = `document.querySelector('[data-setting="hud.launcher"]')`;
    const expanded = `[...${launcherSetting}.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Mở rộng')`;
    await browser.evaluate(`${expanded}.focus()`);
    await activateKey(browser, 'Enter');
    await browser.waitFor(`${LAUNCHER_SETTINGS} && !${LAUNCHER_MENU}`);
    await browser.evaluate(`${SETTINGS_DIALOG}.querySelector('.nv-panel__head button').focus()`);
    await activateKey(browser, 'Enter');
    await browser.waitFor(
      `!${SETTINGS_DIALOG}?.open && document.activeElement === ${LAUNCHER_SETTINGS}`,
      5_000,
    );

    await clickLikePlayer(browser, HIDE_HUD);
    await browser.waitFor(`${HUD_VISIBILITY}?.dataset.hudHidden === 'true'`);
    const first = { x: 125, y: 410, id: 1 };
    const second = { x: 255, y: 410, id: 2 };
    await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first] });
    await browser.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [first, second],
    });
    await browser.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [first, { ...second, x: 315 }],
    });
    await browser.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await browser.evaluate<string>(`${HUD_VISIBILITY}?.dataset.hudHidden`), 'true');

    await browser.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 195, y: 400 }],
    });
    await browser.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await browser.waitFor(`${HUD_VISIBILITY}?.dataset.hudHidden === 'false' && ${COMPACT_STATUS}`);
    assert.deepEqual(consoleErrorsOf(browser.stderr), []);
  } finally {
    await browser.close();
  }
});

test('HUD đang ẩn vẫn báo lỗi khi phòng không trả lời yêu cầu thuê máy', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build room giả để bỏ phản hồi yêu cầu thuê máy');
    return;
  }
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/',
    (state) => state.ready === 'true' && state.roomAvailable === 'true',
    async (browser) => {
      await walkToNearbySeat(browser);
      await pressKey(browser, 'KeyE', 'e');
      await browser.waitFor(RENTAL_SUBMIT);
      await browser.evaluate(`(() => {
        const stringify = JSON.stringify;
        JSON.stringify = function (value, ...args) {
          if (value?.kind === 'seat.request') {
            JSON.stringify = stringify;
            return stringify({ kind: 'move', sequence: 0, position: { x: 0, y: 0, z: 0 }, yaw: 0 });
          }
          return stringify(value, ...args);
        };
      })()`);
      await browser.evaluate(`${RENTAL_SUBMIT}.click()`);
      await browser.waitFor(`!${RENTAL_SUBMIT}`);
      await clickLikePlayer(browser, HIDE_HUD);
      await browser.waitFor(`${HUD_VISIBILITY}?.dataset.hudHidden === 'true'`);
      await browser.waitFor(
        `document.querySelector('[data-zone="notices"]:not([hidden]) [data-notice="seat-timeout"]')`,
        20_000,
      );
      assert.equal(await browser.evaluate<string>(`${HUD_VISIBILITY}?.dataset.hudHidden`), 'true');
      const visibleWithoutAction = (await shownZones(browser)).zones
        .map(({ zone }) => zone)
        .filter((zone) => zone !== 'context-action');
      assert.deepEqual(visibleWithoutAction, ['notices']);
      await captureHud(browser, 'visibility-seat-timeout');
    },
  );
  assert.deepEqual(page.consoleErrors, []);
});

const LANGUAGE_ROW = `document.querySelector('[data-setting="interface.language"]')`;
const SAVED_LANGUAGE = `(JSON.parse(localStorage.getItem('netverse.settings.interface.language') ?? 'null')?.value ?? null)`;

async function openInterfaceSettings(browser: BrowserSession, label: string) {
  await openSettings(browser);
  const tab = `[...${SETTINGS_DIALOG}.querySelectorAll('[role="tab"]')].find((item) => item.textContent.trim() === ${JSON.stringify(label)})`;
  await clickLikePlayer(browser, tab);
  await browser.waitFor(LANGUAGE_ROW);
}

async function chooseInterfaceLocale(browser: BrowserSession, label: string) {
  const button = `[...${LANGUAGE_ROW}.querySelectorAll('button')].find((item) => item.textContent.trim() === ${JSON.stringify(label)})`;
  await browser.evaluate(`${button}.focus()`);
  await activateKey(browser, 'Enter');
}

test('đổi ngôn ngữ HUD chờ tải, giữ máy đang thuê, lưu qua tải lại và khôi phục', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build room giả để giữ phiên thuê qua đổi ngôn ngữ');
    return;
  }
  if (!browserReady(context)) return;
  const browser = (await launchChrome({ width: 1280, height: 720 })) as BrowserSession;
  const lang = 'document.documentElement.lang';
  let releaseEnglish!: () => void;
  try {
    await browser.openPage(origin);
    await browser.waitFor(
      `document.querySelector('#stage')?.dataset.ready === 'true'`,
      PAGE_TIMEOUT,
    );
    await rentNearbySeat(browser);
    await openInterfaceSettings(browser, 'Giao diện');
    await browser.evaluate(`void (window.languageProbe = {
      canvas: document.querySelector('#gl'),
      dialog: ${SETTINGS_DIALOG},
      seat: document.querySelector('#stage').dataset.sessionSeat,
      timer: document.querySelector('[data-session-timer]').textContent,
      navigation: performance.timeOrigin,
    })`);

    await browser.evaluate(`(() => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'netverse.settings.interface.language') {
          window.languageProbe.langAtSave = document.documentElement.lang;
        }
        return setItem.call(this, key, value);
      };
    })()`);

    englishDelay = new Promise<void>((resolve) => {
      releaseEnglish = resolve;
    });
    await chooseInterfaceLocale(browser, 'English');
    await browser.waitFor(`document.querySelector('[data-language-status="loading"]')`);
    await browser.evaluate('void (window.languageProbe.focus = document.activeElement)');
    assert.equal(await browser.evaluate(lang), 'vi');
    assert.equal(await browser.evaluate(SAVED_LANGUAGE), null);
    releaseEnglish();
    englishDelay = null;
    await browser.waitFor(`${lang} === 'en' && ${SAVED_LANGUAGE} === 'en'`);
    assert.equal(
      await browser.evaluate(`window.languageProbe.canvas === document.querySelector('#gl') &&
        window.languageProbe.dialog === ${SETTINGS_DIALOG} && ${SETTINGS_DIALOG}.open &&
        window.languageProbe.seat === document.querySelector('#stage').dataset.sessionSeat &&
        document.querySelector('#stage').dataset.roomAvailable === 'true' &&
        window.languageProbe.focus === document.activeElement &&
        window.languageProbe.navigation === performance.timeOrigin &&
        document.querySelector('[data-session-timer]').textContent <= window.languageProbe.timer`),
      true,
    );
    assert.match(
      await browser.evaluate<string>(`${LANGUAGE_ROW}.textContent`),
      /Interface language/,
    );

    await browser.openPage(origin);
    await browser.waitFor(
      `${lang} === 'en' && document.querySelector('#stage')?.dataset.ready === 'true'`,
      PAGE_TIMEOUT,
    );
    await openInterfaceSettings(browser, 'Interface');
    const reset = `document.querySelector('[data-settings-reset="interface"]')`;
    await browser.evaluate(`${reset}.click()`);
    await browser.waitFor(`${CONFIRM_DIALOG}?.open`);
    assert.match(
      await browser.evaluate<string>(`${CONFIRM_DIALOG}.textContent`),
      /Interface language.*English.*Tiếng Việt/s,
    );
    await browser.evaluate(
      `${CONFIRM_DIALOG}.querySelector('[data-settings-confirm-reset]').click()`,
    );
    await browser.waitFor(`${lang} === 'vi' && ${SAVED_LANGUAGE} === 'vi' && ${UNDO_BUTTON}`);
    await browser.evaluate(`${UNDO_BUTTON}.click()`);
    await browser.waitFor(`${lang} === 'en' && ${SAVED_LANGUAGE} === 'en'`);
    assert.deepEqual(consoleErrorsOf(browser.stderr), []);
  } finally {
    releaseEnglish?.();
    englishDelay = null;
    await browser.close();
  }
});

test('đổi ngôn ngữ HUD gặp gói lỗi giữ lựa chọn và thử lại được', async (context) => {
  if (!browserReady(context, false)) return;
  const browser = (await launchChrome({ width: 1280, height: 720 })) as BrowserSession;
  try {
    await browser.openPage(origin);
    await browser.waitFor(LAUNCHER_SETTINGS);
    await openInterfaceSettings(browser, 'Giao diện');
    englishUnavailable = true;
    await chooseInterfaceLocale(browser, 'English');
    const failure = `document.querySelector('[data-language-status="error"]')`;
    await browser.waitFor(failure, PAGE_TIMEOUT);
    assert.equal(await browser.evaluate('document.documentElement.lang'), 'vi');
    assert.equal(await browser.evaluate(SAVED_LANGUAGE), null);
    assert.match(
      await browser.evaluate<string>(`${LANGUAGE_ROW}.textContent`),
      /Ngôn ngữ giao diện/,
    );
    englishUnavailable = false;
    await browser.evaluate(`${failure}.querySelector('button').click()`);
    await browser.waitFor(`document.documentElement.lang === 'en' && ${SAVED_LANGUAGE} === 'en'`);
    await chooseInterfaceLocale(browser, 'Tiếng Việt');
    await browser.waitFor(`document.documentElement.lang === 'vi' && ${SAVED_LANGUAGE} === 'vi'`);
  } finally {
    englishUnavailable = false;
    await browser.close();
  }
});

test('đổi mức chất lượng trong Cài đặt dựng lại cảnh theo mức mới và giữ sau khi tải lại', async (context) => {
  if (!browserReady(context)) return;
  const browser = (await launchChrome({ width: 1280, height: 720 })) as BrowserSession;
  const stageQuality = `document.querySelector('#stage')?.dataset.quality`;
  const ready = `document.querySelector('#stage')?.dataset.ready === 'true'`;
  try {
    await browser.openPage(origin);
    await browser.waitFor(ready, PAGE_TIMEOUT);
    const automatic = await browser.evaluate<string>(stageQuality);
    assert.ok(['low', 'medium', 'high'].includes(automatic), automatic);
    const chosen = automatic === 'high' ? 'low' : 'high';
    const chosenLabel = chosen === 'high' ? 'Cao' : 'Thấp';

    await openSettings(browser);
    assert.equal(await checkedQuality(browser), 'Tự động');
    await pickQuality(browser, chosenLabel);
    await browser.waitFor(`${stageQuality} === '${chosen}'`, PAGE_TIMEOUT);
    assert.equal(
      await browser.evaluate<string>('document.documentElement.dataset.uiQuality'),
      chosen,
    );
    assert.equal(await checkedQuality(browser), chosenLabel);

    await browser.openPage(origin);
    await browser.waitFor(ready, PAGE_TIMEOUT);
    await browser.waitFor(`${stageQuality} === '${chosen}'`, PAGE_TIMEOUT);
    await openSettings(browser);
    assert.equal(await checkedQuality(browser), chosenLabel, 'tải lại mất mức đã chọn');

    await pickQuality(browser, 'Tự động');
    await browser.waitFor(`${stageQuality} === '${automatic}'`, PAGE_TIMEOUT);
    await browser.openPage(origin);
    await browser.waitFor(ready, PAGE_TIMEOUT);
    await sleep(300);
    assert.equal(await browser.evaluate<string>(stageQuality), automatic);
    assert.deepEqual(consoleErrorsOf(browser.stderr), []);
  } finally {
    await browser.close();
  }
});

for (const size of HUD_SIZES) {
  test(`bảng Cài đặt khớp bản mẫu, khôi phục mặc định hỏi xác nhận và hoàn tác được ở ${size.name}`, async (context) => {
    if (!browserReady(context)) return;
    const build = process.env.NEXT_PUBLIC_ROOM === 'fake' ? 'fake' : 'normal';
    const page = await renderPage(
      '/',
      (state) => state.ready === 'true' && Number(state.frames) >= 1,
      async (browser) => {
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width: size.width,
          height: size.height,
          deviceScaleFactor: 1,
          mobile: size.mobile,
        });
        await sleep(400);
        const stageQuality = `document.querySelector('#stage')?.dataset.quality`;
        const automatic = await browser.evaluate<string>(stageQuality);
        assert.equal(
          await browser.evaluate<boolean>(`Boolean(${DEBUG_PANEL})`),
          false,
          'bản build hiện bảng gỡ lỗi khi đang đi bộ',
        );
        await captureSettings(browser, `${build}-${size.name}-walking`);
        const launcher = await browser.evaluate<{ inLauncher: boolean; shape: string }>(`(() => {
          const button = ${LAUNCHER_SETTINGS} ?? ${LAUNCHER_MENU};
          return {
            inLauncher: Boolean(button?.closest('[data-zone="launcher"]')),
            shape: button?.dataset.shape ?? '',
          };
        })()`);
        assert.deepEqual(launcher, { inLauncher: true, shape: 'bevel-all' });

        await openSettings(browser);
        const layout = await settingsLayout(browser);
        assertSettingsFits(layout, size.mobile, size.name);
        assert.deepEqual(
          layout.locked.map((label) => label.replace(/Sau$/, '').trim()),
          [
            'Âm thanh',
            'Điều khiển',
            'Micro và giọng',
            'Màn hình và chia sẻ',
            'Riêng tư',
            'Thông báo',
          ],
        );
        assert.ok(layout.locked.every((label) => label.endsWith('Sau')));
        assert.deepEqual(await resetState(browser), { disabled: true, text: 'Đang ở mặc định' });
        await captureSettings(browser, `${build}-${size.name}-settings`);

        await pickQuality(browser, automatic === 'high' ? 'Thấp' : 'Cao');
        const chosenLabel = automatic === 'high' ? 'Thấp' : 'Cao';
        await browser.waitFor(`${stageQuality} !== '${automatic}'`, PAGE_TIMEOUT);
        assert.deepEqual(await resetState(browser), {
          disabled: false,
          text: 'Khôi phục mặc định (1)',
        });

        await clickLikePlayer(browser, RESET_BUTTON);
        await browser.waitFor(`${CONFIRM_DIALOG}?.open`);
        await sleep(200);
        const confirm = await browser.evaluate<{ title: string; body: string; rows: string[][] }>(
          `(() => {
            const dialog = ${CONFIRM_DIALOG};
            return {
              title: dialog.querySelector('h2')?.textContent.trim() ?? '',
              body: dialog.textContent,
              rows: [...dialog.querySelectorAll('tbody tr')].map((row) =>
                [...row.querySelectorAll('td, th')].map((cell) => cell.textContent.trim()),
              ),
            };
          })()`,
        );
        assert.equal(confirm.title, 'Khôi phục Đồ hoạ về mặc định?');
        assert.match(confirm.body, /Các nhóm khác giữ nguyên/);
        assert.deepEqual(confirm.rows, [['Mức chất lượng', chosenLabel, 'Tự động']]);
        await captureSettings(browser, `${build}-${size.name}-confirm`);

        await pressKey(browser, 'Escape', 'Escape');
        await browser.waitFor(`!${CONFIRM_DIALOG}?.open`);
        await sleep(200);
        assert.equal(
          await browser.evaluate<boolean>(`Boolean(${SETTINGS_DIALOG}?.open)`),
          true,
          'Esc trong hộp xác nhận đóng cả bảng Cài đặt',
        );
        assert.equal(await checkedQuality(browser), chosenLabel, 'huỷ xác nhận vẫn khôi phục');

        await clickLikePlayer(browser, RESET_BUTTON);
        await browser.waitFor(`${CONFIRM_DIALOG}?.open`);
        await clickLikePlayer(
          browser,
          `${CONFIRM_DIALOG}.querySelector('[data-settings-confirm-reset]')`,
        );
        await browser.waitFor(`!${CONFIRM_DIALOG}?.open && ${UNDO_BUTTON}`);
        await browser.waitFor(`${stageQuality} === '${automatic}'`, PAGE_TIMEOUT);
        await sleep(200);
        assert.equal(await checkedQuality(browser), 'Tự động');
        assert.deepEqual(await resetState(browser), { disabled: true, text: 'Đang ở mặc định' });
        assert.equal(
          await browser.evaluate<boolean>(`document.activeElement === ${UNDO_BUTTON}`),
          true,
          'Hoàn tác chưa nhận tiêu điểm sau khi khôi phục',
        );
        assert.match(
          await browser.evaluate<string>(`${UNDO_BUTTON}.parentElement.textContent`),
          /Đã khôi phục 1 cài đặt về mặc định/,
        );
        await captureSettings(browser, `${build}-${size.name}-after-reset`);

        await clickLikePlayer(browser, UNDO_BUTTON);
        await browser.waitFor(`!${UNDO_BUTTON}`);
        await browser.waitFor(`${stageQuality} !== '${automatic}'`, PAGE_TIMEOUT);
        assert.equal(await checkedQuality(browser), chosenLabel);
        assert.deepEqual(await resetState(browser), {
          disabled: false,
          text: 'Khôi phục mặc định (1)',
        });
        await captureSettings(browser, `${build}-${size.name}-after-undo`);

        const other = size.mobile ? HUD_SIZES[0] : HUD_SIZES[1];
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width: other.width,
          height: other.height,
          deviceScaleFactor: 1,
          mobile: other.mobile,
        });
        await sleep(400);
        assertSettingsFits(
          await settingsLayout(browser),
          other.mobile,
          `${size.name} → ${other.name}`,
          { resized: true },
        );
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width: size.width,
          height: size.height,
          deviceScaleFactor: 1,
          mobile: size.mobile,
        });
        await sleep(400);

        await clickLikePlayer(
          browser,
          `${SETTINGS_DIALOG}.querySelector('.nv-panel__head button')`,
        );
        await browser.waitFor(`!${SETTINGS_DIALOG}?.open`);
        assert.equal(
          await browser.evaluate<boolean>(
            `document.activeElement?.dataset.launcher === (${LAUNCHER_MENU} ? 'menu' : 'settings')`,
          ),
          true,
          'đóng bảng không trả tiêu điểm về nút Cài đặt',
        );

        await openSettings(browser);
        await pickQuality(browser, 'Tự động');
        await browser.waitFor(`${stageQuality} === '${automatic}'`, PAGE_TIMEOUT);
        await pressKey(browser, 'Escape', 'Escape');
        await browser.waitFor(`!${SETTINGS_DIALOG}?.open`);
        assert.equal(await browser.evaluate<string>(stageQuality), automatic);
      },
    );
    assert.deepEqual(page.consoleErrors, []);
  });
}

test('bảng Cài đặt đi được bằng bàn phím: nhóm, ô chọn chất lượng, khôi phục', async (context) => {
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      const stageQuality = `document.querySelector('#stage')?.dataset.quality`;
      const automatic = await browser.evaluate<string>(stageQuality);
      await browser.evaluate(`document.querySelector('[data-launcher="settings"]').focus()`);
      await activateKey(browser, 'Enter');
      await browser.waitFor(`${SETTINGS_DIALOG}?.open && ${QUALITY_ROW}`);
      await sleep(200);
      const focusPath: string[] = [];
      const where = `(() => {
        const active = document.activeElement;
        if (active?.getAttribute('role') === 'tab') return 'tab:' + active.textContent.trim();
        if (active?.closest('[data-setting]')) return 'setting:' + active.textContent.trim();
        if (active?.dataset.settingsReset) return 'reset';
        if (active?.closest('.nv-panel__head')) return 'close';
        return active?.tagName ?? '';
      })()`;
      for (let step = 0; step < 6; step += 1) {
        focusPath.push(await browser.evaluate<string>(where));
        await pressKey(browser, 'Tab', 'Tab');
        await sleep(80);
      }
      assert.ok(focusPath.includes('tab:Đồ hoạ'), focusPath.join(' > '));
      assert.ok(
        focusPath.some((stop) => stop.startsWith('setting:')),
        focusPath.join(' > '),
      );
      assert.ok(
        !focusPath.some((stop) => stop.startsWith('tab:Âm thanh')),
        'nhóm khoá nhận tiêu điểm',
      );

      await browser.evaluate(
        `[...${QUALITY_ROW}.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Tự động').focus()`,
      );
      const target = automatic === 'high' ? 'Thấp' : 'Cao';
      for (let step = 0; step < 4; step += 1) {
        if (
          (await browser.evaluate<string>(`document.activeElement.textContent.trim()`)) === target
        )
          break;
        await pressKey(browser, 'ArrowRight', 'ArrowRight');
        await sleep(80);
      }
      assert.equal(
        await browser.evaluate<string>(`document.activeElement.textContent.trim()`),
        target,
      );
      await browser.send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: ' ',
        code: 'Space',
        text: ' ',
        windowsVirtualKeyCode: 32,
      });
      await browser.send('Input.dispatchKeyEvent', {
        type: 'keyUp',
        key: ' ',
        code: 'Space',
        windowsVirtualKeyCode: 32,
      });
      await browser.waitFor(`${stageQuality} !== '${automatic}'`, PAGE_TIMEOUT);
      assert.equal(await checkedQuality(browser), target);

      await browser.evaluate(`${RESET_BUTTON}.focus()`);
      await activateKey(browser, 'Enter');
      await browser.waitFor(`${CONFIRM_DIALOG}?.open`);
      await sleep(200);
      await browser.evaluate(
        `${CONFIRM_DIALOG}.querySelector('[data-settings-confirm-reset]').focus()`,
      );
      await activateKey(browser, 'Enter');
      await browser.waitFor(`${UNDO_BUTTON} && document.activeElement === ${UNDO_BUTTON}`);
      await browser.waitFor(`${stageQuality} === '${automatic}'`, PAGE_TIMEOUT);
      await pressKey(browser, 'Escape', 'Escape');
      await browser.waitFor(`!${SETTINGS_DIALOG}?.open`);
    },
  );
  assert.deepEqual(page.consoleErrors, []);
});

test('URL có ?debug hiện bảng gỡ lỗi cạnh HUD người chơi', async (context) => {
  if (!browserReady(context)) return;
  const build = process.env.NEXT_PUBLIC_ROOM === 'fake' ? 'fake' : 'normal';
  for (const size of HUD_SIZES) {
    const page = await renderPage(
      '/?debug',
      (state) => state.ready === 'true' && Number(state.frames) >= 1,
      async (browser) => {
        await browser.send('Emulation.setDeviceMetricsOverride', {
          width: size.width,
          height: size.height,
          deviceScaleFactor: 1,
          mobile: size.mobile,
        });
        await browser.waitFor(`Boolean(${DEBUG_PANEL})`);
        await sleep(400);
        await captureSettings(browser, `${build}-${size.name}-debug`);
      },
    );
    assert.deepEqual(page.consoleErrors, []);
  }
});

const LANDSCAPE_PHONE = { width: 852, height: 345, deviceScaleFactor: 1, mobile: false };

async function landscapeLayout(browser: BrowserSession) {
  await sleep(400);
  const layout = await shownZones(browser);
  const spill = await browser.evaluate<string[]>(`[...document.querySelectorAll('[data-zone]')]
    .filter((zone) => !zone.hidden)
    .flatMap((zone) => {
      const box = zone.getBoundingClientRect();
      return [...zone.querySelectorAll('*')]
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && (rect.left < box.left - 0.5 || rect.right > box.right + 0.5);
        })
        .map((element) => zone.dataset.zone + ' ' + (element.className || element.tagName));
    })`);
  return { layout, spill };
}

test('màn ngang điện thoại 852 × 345: thẻ trạng thái giữ bề ngang, không vùng nào tràn hay đè nhau, ngồi máy mở dạng thanh', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build development với room giả');
    return;
  }
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      await browser.send('Emulation.setDeviceMetricsOverride', LANDSCAPE_PHONE);
      await browser.waitFor(`document.querySelector('#stage')?.dataset.roomAvailable === 'true'`);
      const statusWidths: number[] = [];
      const check = async (label: string) => {
        const { layout, spill } = await landscapeLayout(browser);
        assertZonesApart(layout, LANDSCAPE_PHONE.width, LANDSCAPE_PHONE.height, label);
        assert.deepEqual(spill, [], `${label}: phần tử tràn khỏi vùng`);
        const status = layout.zones.find((zone) => zone.zone === 'status');
        assert.ok(status, label);
        statusWidths.push(Math.round(status.right - status.left));
        await captureHud(browser, `landscape-852x345-${label}`);
      };
      await check('walking');
      await walkToNearbySeat(browser);
      await browser.waitFor(`Boolean(document.querySelector('[data-context-action]'))`);
      await check('near-seat');
      await pressKey(browser, 'KeyE', 'e');
      await browser.waitFor(RENTAL_SUBMIT);
      await browser.evaluate(`${RENTAL_SUBMIT}.click()`);
      await browser.waitFor(
        `document.querySelector('#stage')?.dataset.seatReady === 'true'`,
        PAGE_TIMEOUT,
      );
      await browser.waitFor(`document.querySelector('[data-session-bar]')`);
      assert.equal(
        await browser.evaluate<boolean>(`Boolean(document.querySelector('[data-seat-desktop]'))`),
        false,
        'màn thấp ngồi xong phải mở dạng thanh, không mở màn hình máy to',
      );
      await check('seated-bar');
      await browser.evaluate(`document.querySelector('[data-desktop-restore]')?.click()`);
      await browser.waitFor(`document.querySelector('[data-seat-desktop]')`);
      await check('seated-desktop');
      assert.equal(
        new Set(statusWidths).size,
        1,
        `thẻ trạng thái đổi bề ngang: ${statusWidths.join(', ')}`,
      );
    },
  );
  assert.deepEqual(page.consoleErrors, []);
});

const PEOPLE_DIALOG = `document.querySelector('dialog[data-people-dialog][open]')`;
const PROFILE_STATE = `${PEOPLE_DIALOG}?.querySelector('[data-profile-state]')?.dataset.profileState`;

function personRow(playerId: string) {
  return `${PEOPLE_DIALOG}?.querySelector('[data-person="${playerId}"]')`;
}

async function openPeopleList(browser: BrowserSession) {
  const launcher = `document.querySelector('[data-launcher="people"]')`;
  if (!(await browser.evaluate<boolean>(`Boolean(${launcher})`))) {
    await clickLikePlayer(browser, `document.querySelector('[data-launcher="menu"]')`);
  }
  await browser.waitFor(launcher);
  await clickLikePlayer(browser, launcher);
  await browser.waitFor(`Boolean(${PEOPLE_DIALOG}?.querySelector('[data-people-list]'))`);
}

const OPEN_MENU = `document.querySelector('.nv-menu[data-state="open"]')`;

const OPEN_ROW_ACTIONS = `document.querySelectorAll('.nv-list-item__actions')`;

function rowActions(playerId: string) {
  return `${personRow(playerId)}?.querySelector('.nv-list-item__actions')`;
}

async function openRowActions(browser: BrowserSession, playerId: string) {
  await browser.evaluate(`${personRow(playerId)}?.scrollIntoView({ block: 'nearest' })`);
  await clickLikePlayer(browser, `${personRow(playerId)}?.querySelector('button')`);
  await browser.waitFor(`Boolean(${rowActions(playerId)}?.querySelector('[data-item]'))`);
  return browser.evaluate<[string, boolean][]>(
    `[...${rowActions(playerId)}.querySelectorAll('[data-item]')].map((item) => [item.dataset.item, item.disabled])`,
  );
}

async function closeRowActions(browser: BrowserSession, playerId: string) {
  await clickLikePlayer(browser, `${personRow(playerId)}?.querySelector('button')`);
  await browser.waitFor(`${OPEN_ROW_ACTIONS}.length === 0`);
}

async function chooseRowAction(browser: BrowserSession, playerId: string, item: string) {
  await clickLikePlayer(browser, `${rowActions(playerId)}?.querySelector('[data-item="${item}"]')`);
}

async function chooseMenuItem(browser: BrowserSession, item: string) {
  await clickLikePlayer(browser, `${OPEN_MENU}?.querySelector('[data-item="${item}"]')`);
  await browser.waitFor(`!${OPEN_MENU}`);
}

async function openProfileFromList(browser: BrowserSession, playerId: string) {
  await openRowActions(browser, playerId);
  await chooseRowAction(browser, playerId, 'profile');
  await browser.waitFor(`Boolean(${PROFILE_STATE})`);
}

async function typeIntoPeopleSearch(browser: BrowserSession, value: string) {
  const field = `${PEOPLE_DIALOG}?.querySelector('[data-people-search]')`;
  await browser.evaluate(`(${field}).focus(); (${field}).select()`);
  await browser.send('Input.insertText', { text: value });
  await browser.waitFor(`(${field}).value === ${JSON.stringify(value)}`);
}

function shownPeopleIds(browser: BrowserSession) {
  return browser.evaluate<string[]>(
    `[...${PEOPLE_DIALOG}.querySelectorAll('[data-person]')].map((row) => row.dataset.person)`,
  );
}

async function backToList(browser: BrowserSession) {
  await clickLikePlayer(browser, `${PEOPLE_DIALOG}?.querySelector('.nv-dialog__actions button')`);
  await browser.waitFor(`Boolean(${PEOPLE_DIALOG}?.querySelector('[data-people-list]'))`);
}

async function closePeople(browser: BrowserSession) {
  await clickLikePlayer(browser, `${PEOPLE_DIALOG}?.querySelector('.nv-icon-button')`);
  await browser.waitFor(`!${PEOPLE_DIALOG}`);
}

function withoutRefusedProfiles(errors: string[]) {
  return errors.filter((line) => !/status of (403|404)/.test(line));
}

test('chưa đăng nhập: danh sách người trong tiệm có khách, mở hồ sơ thì mời đăng nhập, không gọi API hồ sơ', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build development với room giả');
    return;
  }
  if (!browserReady(context)) return;
  const before = identityCalls.length;
  const page = await renderPage(
    '/?people=1',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      await openPeopleList(browser);
      await browser.waitFor(
        `${PEOPLE_DIALOG}.querySelectorAll('[data-person]').length === ${Object.keys(FAKE_PEOPLE).length}`,
      );
      assert.match(
        String(await browser.evaluate(`${personRow(FAKE_PEOPLE.guest)}?.textContent`)),
        /Khách/,
        'khách hiện là khách',
      );
      await browser.waitFor(
        `${personRow(FAKE_PEOPLE.guest)}?.querySelector('img.nv-avatar')?.src.startsWith('data:image/png')`,
      );
      assert.equal(
        await browser.evaluate(`${personRow(FAKE_PEOPLE.first)}?.querySelector('img')`),
        null,
        'chưa đăng nhập thì dòng tài khoản không có ảnh đại diện từ kho',
      );
      await openProfileFromList(browser, FAKE_PEOPLE.first);
      assert.equal(await browser.evaluate(PROFILE_STATE), 'signed-out');
      await backToList(browser);
      assert.deepEqual(
        await openRowActions(browser, FAKE_PEOPLE.guest),
        [['find', false]],
        'dòng của khách chỉ có tìm trong tiệm',
      );
      await closeRowActions(browser, FAKE_PEOPLE.guest);
      await openProfileFromList(browser, FAKE_PEOPLE.second);
      await clickLikePlayer(
        browser,
        `${PEOPLE_DIALOG}?.querySelector('[data-profile-state="signed-out"] button')`,
      );
      await browser.waitFor(
        `!${PEOPLE_DIALOG} && Boolean(document.querySelector('dialog[open] [name="password"]'))`,
      );
    },
  );
  assert.deepEqual(
    identityCalls.slice(before).filter((path) => path.startsWith('players/')),
    [],
    'chưa đăng nhập thì không gọi API hồ sơ',
  );
  assert.deepEqual(page.consoleErrors, []);
});

test('chạm vào chỗ có người đứng sau tường thì không mở hồ sơ', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build development với room giả');
    return;
  }
  if (!browserReady(context)) return;
  const page = await renderPage(
    '/?people=behind-wall',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      await openPeopleList(browser);
      await browser.waitFor(`Boolean(${personRow(FAKE_PEOPLE.first)})`);
      await closePeople(browser);
      const size = await browser.evaluate<{ width: number; height: number }>(
        `(() => { const box = document.getElementById('gl').getBoundingClientRect(); return { width: box.width, height: box.height }; })()`,
      );
      for (let y = size.height * 0.1; y < size.height * 0.9; y += 24) {
        for (let x = size.width * 0.1; x < size.width * 0.9; x += 24) {
          for (const type of ['mousePressed', 'mouseReleased']) {
            await browser.send('Input.dispatchMouseEvent', {
              type,
              x,
              y,
              button: 'left',
              clickCount: 1,
            });
          }
          assert.equal(
            await browser.evaluate<boolean>(`Boolean(${PEOPLE_DIALOG})`),
            false,
            `chạm tại ${Math.round(x)}, ${Math.round(y)} xuyên tường mở hồ sơ`,
          );
        }
      }
    },
  );
  assert.deepEqual(page.consoleErrors, []);
});

test('đã đăng nhập: mở đúng hồ sơ từ danh sách và bằng cách chạm vào nhân vật; khoá và không tồn tại báo khác nhau', async (context) => {
  if (process.env.NEXT_PUBLIC_ROOM !== 'fake') {
    context.skip('cần bản build development với room giả');
    return;
  }
  if (!browserReady(context)) return;
  setFixtureSignedUp();
  const page = await renderPage(
    '/?people=1',
    (state) => state.ready === 'true' && Number(state.frames) >= 1,
    async (browser) => {
      const dialog = `document.querySelector('dialog[open]')`;
      const accountButton = `document.querySelector('[aria-label="Tài khoản"] button[data-account-primary]:not([disabled])')`;
      await browser.waitFor(accountButton);
      await browser.evaluate(`(${accountButton}).click()`);
      await browser.waitFor(`Boolean(${dialog}?.querySelector('[name="password"]'))`);
      for (const [name, value] of [
        ['email', 'player@example.test'],
        ['password', 'test-password-1'],
      ]) {
        await browser.evaluate(
          `(${dialog}.querySelector('[name="${name}"]')).value = ${JSON.stringify(value)}`,
        );
      }
      await browser.evaluate(
        `(${dialog}.querySelector('button[type="submit"]:not([disabled])')).click()`,
      );
      await browser.waitFor(
        `Boolean(document.querySelector('[aria-label="Tài khoản"] .nv-player-name__handle')) && !document.querySelector('dialog[open]')`,
      );

      await openPeopleList(browser);
      const first = FIXTURE_PLAYERS[FAKE_PEOPLE.first];
      const second = FIXTURE_PLAYERS[FAKE_PEOPLE.second];
      await browser.waitFor(
        `${personRow(FAKE_PEOPLE.first)}?.textContent?.includes('@${first.username}') && ${personRow(FAKE_PEOPLE.second)}?.textContent?.includes('@${second.username}')`,
      );
      for (const [playerId, expected] of [
        [FAKE_PEOPLE.first, first],
        [FAKE_PEOPLE.second, second],
      ] as const) {
        const rowImage = `${personRow(playerId)}?.querySelector('button img.nv-avatar[data-size="sm"]')`;
        await browser.waitFor(`${rowImage}?.complete && ${rowImage}.naturalWidth === 64`);
        assert.equal(
          await browser.evaluate(`new URL(${rowImage}.src).pathname`),
          `/api/media-fixture/${expected.avatar.mediaId}/64.webp`,
          'mỗi dòng có ảnh đại diện 64 px',
        );
      }
      assert.equal(
        mediaCalls.filter((path) => path === 'issue-download-urls').length >= 1,
        true,
        'ảnh đại diện lấy đường dẫn theo lô',
      );
      for (const [playerId, expected] of [
        [FAKE_PEOPLE.first, first],
        [FAKE_PEOPLE.second, second],
      ] as const) {
        await openProfileFromList(browser, playerId);
        assert.equal(await browser.evaluate(PROFILE_STATE), 'ready');
        await browser.waitFor(
          `${PEOPLE_DIALOG}?.querySelector('.nv-character-stage__frame img')?.complete && ${PEOPLE_DIALOG}.querySelector('.nv-player-card img')?.complete`,
        );
        const matteOf = (selector: string) => `(() => {
            const image = ${PEOPLE_DIALOG}.querySelector('${selector}');
            const canvas = document.createElement('canvas');
            canvas.width = 36;
            canvas.height = 48;
            const context = canvas.getContext('2d');
            context.drawImage(image, 0, 0, 36, 48);
            const { data } = context.getImageData(0, 0, 36, 48);
            let lit = 0;
            let covered = 0;
            const tones = new Set();
            for (let index = 0; index < data.length; index += 4) {
              if (data[index + 3] < 200) continue;
              covered += 1;
              lit += data[index] * 0.2126 + data[index + 1] * 0.7152 + data[index + 2] * 0.0722;
              tones.add(data[index] >> 4);
            }
            const corners = [0, 35, 36 * 47, 36 * 48 - 1].map((cell) => data[cell * 4 + 3]);
            return {
              png: image.src.startsWith('data:image/png'),
              covered: covered / (36 * 48),
              light: covered ? lit / covered : 0,
              tones: tones.size,
              corners: Math.max(...corners),
            };
          })()`;
        assert.equal(
          await browser.evaluate(
            `new URL(${PEOPLE_DIALOG}.querySelector('.nv-player-card img.nv-avatar').src).pathname`,
          ),
          `/api/media-fixture/${expected.avatar.mediaId}/256.webp`,
          'thẻ hồ sơ dùng ảnh đại diện 256 px của người chơi',
        );
        for (const [selector, shot] of [['.nv-character-stage__frame img', 'toàn thân']] as const) {
          const matte = await browser.evaluate<{
            png: boolean;
            covered: number;
            light: number;
            tones: number;
            corners: number;
          }>(matteOf(selector));
          assert.ok(
            matte.png && matte.corners === 0 && matte.covered > 0.1 && matte.covered < 0.8,
            `ảnh ${shot} tách nền trong suốt và nhân vật chiếm phần lớn khung: ${JSON.stringify(matte)}`,
          );
          assert.ok(
            matte.light > 60 && matte.tones > 4,
            `ảnh ${shot} chụp dưới đèn studio nên nhân vật sáng rõ: ${JSON.stringify(matte)}`,
          );
        }
        assert.match(
          String(
            await browser.evaluate(
              `${PEOPLE_DIALOG}.querySelector('[data-profile-fact="days"] .nv-text[data-variant="value"]')?.textContent`,
            ),
          ),
          /^\d+ ngày$/,
        );
        await browser.evaluate(
          `[...${PEOPLE_DIALOG}.querySelectorAll('.nv-tabs__tab')].find((tab) => tab.textContent === 'Nhân vật').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))`,
        );
        const turn = `${PEOPLE_DIALOG}.querySelector('.nv-tabs__panel:not([hidden]) [role="slider"]')`;
        await browser.waitFor(
          `${turn} && ${PEOPLE_DIALOG}.querySelector('.nv-tabs__panel:not([hidden]) .nv-character-stage__pedestal')`,
          20_000,
        );
        await browser.evaluate(
          `${PEOPLE_DIALOG}.querySelector('.nv-tabs__panel:not([hidden]) .nv-character-stage__controls button:last-of-type').click()`,
        );
        await browser.waitFor(`${turn}.getAttribute('aria-valuenow') === '0'`);
        await browser.evaluate(
          `${turn}.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`,
        );
        await browser.waitFor(`Number(${turn}.getAttribute('aria-valuenow')) > 0`);
        assert.equal(
          await browser.evaluate(
            `${PEOPLE_DIALOG}.querySelector('.nv-tabs__panel:not([hidden]) .nv-character-stage__turn canvas').width > 0`,
          ),
          true,
          'khung xoay đã vẽ ảnh nhân vật',
        );
        assert.match(
          String(
            await browser.evaluate(
              `${PEOPLE_DIALOG}.querySelector('.nv-player-card__facts')?.textContent`,
            ),
          ),
          /^Tham gia tháng \d+ năm 2026$/,
        );
        assert.equal(
          await browser.evaluate(
            `${PEOPLE_DIALOG}.querySelector('.nv-player-name__name')?.textContent`,
          ),
          expected.displayName,
        );
        assert.equal(
          await browser.evaluate(
            `${PEOPLE_DIALOG}.querySelector('.nv-player-name__handle')?.textContent`,
          ),
          `@${expected.username}`,
        );
        await backToList(browser);
      }
      for (const [playerId, state] of [
        [FAKE_PEOPLE.locked, 'locked'],
        [FAKE_PEOPLE.missing, 'missing'],
      ] as const) {
        await openProfileFromList(browser, playerId);
        assert.equal(await browser.evaluate(PROFILE_STATE), state, playerId);
        await backToList(browser);
        await browser.waitFor(
          `document.activeElement === ${personRow(playerId)}?.querySelector('button')`,
        );
      }

      assert.deepEqual(await openRowActions(browser, FAKE_PEOPLE.first), [
        ['profile', false],
        ['find', false],
        ['chat', true],
        ['friend', true],
      ]);
      await openRowActions(browser, FAKE_PEOPLE.guest);
      assert.equal(
        await browser.evaluate(`${OPEN_ROW_ACTIONS}.length`),
        1,
        'mở dòng khác thì dòng trước thu lại',
      );
      await closeRowActions(browser, FAKE_PEOPLE.guest);
      const statuses = await browser.evaluate<string[]>(
        `[...${PEOPLE_DIALOG}.querySelectorAll('[data-person-status]')].map((line) => line.textContent)`,
      );
      assert.ok(
        statuses.length === Object.keys(FAKE_PEOPLE).length &&
          statuses.every((line) => /^Đang đứng · (cách \d+ m|ngay cạnh bạn)$/.test(line ?? '')),
        `mỗi dòng ghi đang làm gì và cách bao xa: ${JSON.stringify(statuses)}`,
      );
      const distances = await browser.evaluate<number[]>(
        `[...${PEOPLE_DIALOG}.querySelectorAll('[data-person]')].map((row) => Number(row.dataset.distance))`,
      );
      assert.deepEqual(
        distances,
        [...distances].sort((a, b) => a - b),
        'người gần đứng trước',
      );
      await typeIntoPeopleSearch(browser, `@${first.username}`);
      await browser.waitFor(`${PEOPLE_DIALOG}.querySelectorAll('[data-person]').length === 1`);
      assert.deepEqual(await shownPeopleIds(browser), [FAKE_PEOPLE.first]);
      await clickLikePlayer(browser, `${PEOPLE_DIALOG}?.querySelector('.nv-field__clear')`);
      await browser.waitFor(
        `${PEOPLE_DIALOG}.querySelectorAll('[data-person]').length === ${Object.keys(FAKE_PEOPLE).length}`,
      );
      await clickLikePlayer(
        browser,
        `[...${PEOPLE_DIALOG}.querySelectorAll('.nv-segmented__item')].find((item) => item.textContent === 'Khách')`,
      );
      await browser.waitFor(`${PEOPLE_DIALOG}.querySelectorAll('[data-person]').length === 1`);
      assert.deepEqual(await shownPeopleIds(browser), [FAKE_PEOPLE.guest]);
      await openRowActions(browser, FAKE_PEOPLE.guest);
      await chooseRowAction(browser, FAKE_PEOPLE.guest, 'find');
      await browser.waitFor(
        `!${PEOPLE_DIALOG} && document.querySelector('[data-finding]')?.dataset.finding === ${JSON.stringify(FAKE_PEOPLE.guest)}`,
      );
      assert.match(
        String(await browser.evaluate(`document.querySelector('[data-finding]')?.textContent`)),
        /^Đang tìm Khách/,
      );
      await clickLikePlayer(browser, `document.querySelector('[data-finding] .nv-chip__remove')`);
      await browser.waitFor(`!document.querySelector('[data-finding]')`);

      const tapped = new Set<string>();
      const size = await browser.evaluate<{ width: number; height: number }>(
        `(() => { const box = document.getElementById('gl').getBoundingClientRect(); return { width: box.width, height: box.height }; })()`,
      );
      scan: for (let y = size.height * 0.3; y < size.height * 0.85; y += 20) {
        for (let x = size.width * 0.2; x < size.width * 0.8; x += 20) {
          for (const type of ['mousePressed', 'mouseReleased']) {
            await browser.send('Input.dispatchMouseEvent', {
              type,
              x,
              y,
              button: 'left',
              clickCount: 1,
            });
          }
          if (!(await browser.evaluate<boolean>(`Boolean(${PEOPLE_DIALOG})`))) continue;
          await browser.waitFor(`Boolean(${PROFILE_STATE})`);
          if ((await browser.evaluate(PROFILE_STATE)) === 'ready') {
            tapped.add(
              String(
                await browser.evaluate(
                  `${PEOPLE_DIALOG}.querySelector('.nv-player-name__handle')?.textContent`,
                ),
              ),
            );
          }
          await closePeople(browser);
          if (tapped.size >= 2) break scan;
        }
      }
      assert.deepEqual(
        [...tapped].sort(),
        [`@${first.username}`, `@${second.username}`].sort(),
        'chạm vào hai nhân vật mở đúng hai hồ sơ khác nhau',
      );

      const personHint = `document.querySelector('[data-context-action^="person:"]')`;
      await pressKeysUntil(browser, [['KeyW', 'w']], personHint);
      assert.ok(
        await browser.evaluate<boolean>(`Boolean(${personHint})`),
        'đi tới gần người chơi khác thì hiện gợi ý tương tác',
      );
      const nearId = String(await browser.evaluate(`${personHint}.dataset.person`));
      const near = (
        FIXTURE_PLAYERS as Record<string, (typeof FIXTURE_PLAYERS)[keyof typeof FIXTURE_PLAYERS]>
      )[nearId];
      assert.ok(near, `người ở gần là người có tài khoản: ${nearId}`);
      await browser.waitFor(
        `${personHint}.textContent.includes(${JSON.stringify(near.displayName)})`,
      );
      await pressKey(browser, 'KeyE', 'e');
      await browser.waitFor(`Boolean(${OPEN_MENU})`);
      assert.deepEqual(
        await browser.evaluate(
          `[...${OPEN_MENU}.querySelectorAll('.nv-menu__item')].map((item) => [item.dataset.item, item.hasAttribute('data-disabled')])`,
        ),
        [
          ['profile', false],
          ['chat', true],
          ['friend', true],
        ],
      );
      await chooseMenuItem(browser, 'profile');
      await browser.waitFor(`${PROFILE_STATE} === 'ready'`);
      assert.equal(
        await browser.evaluate(
          `${PEOPLE_DIALOG}.querySelector('.nv-player-name__handle')?.textContent`,
        ),
        `@${near.username}`,
      );
      await closePeople(browser);
    },
  );
  assert.deepEqual(withoutRefusedProfiles(page.consoleErrors), []);
});
