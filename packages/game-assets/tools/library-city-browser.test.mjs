import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { findChrome, launchChrome } from '../../../scripts/browser/cdp.mjs';
import { cityPlan } from '../runtime/city-map.mjs';
import { resolveRequestPath, contentTypeOf } from './library-files.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const threeRoot = dirname(dirname(require.resolve('three')));
const read = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));

const distance = (a, b) => Math.hypot(...a.map((value, index) => value - b[index]));

async function drag(browser, from, to, button) {
  const buttons = button === 'left' ? 1 : 2;
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...from });
  await browser.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    ...from,
    button,
    buttons,
    clickCount: 1,
  });
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...to, button, buttons });
  await browser.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    ...to,
    button,
    buttons: 0,
    clickCount: 1,
  });
}

async function checkResize(browser) {
  const initial = await browser.evaluate('window.__cityMetrics()');
  const centre = await browser.evaluate(
    `(() => { const box = document.querySelector('#city-gl').getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()`,
  );
  await drag(browser, centre, { x: centre.x + 100, y: centre.y + 30 }, 'left');
  await drag(browser, centre, { x: centre.x + 40, y: centre.y + 20 }, 'right');
  await browser.send('Input.dispatchMouseEvent', {
    type: 'mouseWheel',
    ...centre,
    deltaX: 0,
    deltaY: -150,
  });
  await browser.waitFor(
    `(() => {
    const next = window.__cityMetrics(), last = window.__cityLastPose;
    window.__cityLastPose = next;
    return last && Math.hypot(...next.camera.map((value, index) => value - last.camera[index])) < 0.00001 && Math.hypot(...next.target.map((value, index) => value - last.target[index])) < 0.00001;
  })()`,
    30000,
  );
  const before = await browser.evaluate('window.__cityMetrics()');
  assert.ok(distance(initial.camera, before.camera) > 0.01);
  assert.ok(distance(initial.target, before.target) > 0.01);
  await browser.send('Emulation.setDeviceMetricsOverride', {
    width: 900,
    height: 760,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await browser.waitFor(
    `window.__cityMetrics().aspect !== ${before.aspect} && document.querySelector('#city-gl').width === document.querySelector('#city-host').clientWidth`,
  );
  const after = await browser.evaluate(
    `({ ...window.__cityMetrics(), expectedAspect: document.querySelector('#city-host').clientWidth / document.querySelector('#city-host').clientHeight })`,
  );
  assert.ok(
    distance(before.camera, after.camera) < 0.001,
    'Resize must preserve the inspected camera position',
  );
  assert.ok(
    distance(before.target, after.target) < 0.001,
    'Resize must preserve the inspected orbit target',
  );
  assert.equal(after.aspect, after.expectedAspect);
  await browser.evaluate(`document.querySelector('#city-reset').click()`);
  const reset = await browser.evaluate('window.__cityMetrics()');
  assert.ok(distance(reset.camera, after.camera) > 0.01);
  assert.ok(distance(reset.target, initial.target) < 0.001);
  await browser.send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 960,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await browser.waitFor(`window.__cityMetrics().aspect !== ${reset.aspect}`);
}

test(
  'mở Thành phố, giữ góc đã soi khi resize, reset, đổi camera và catalog; map lạ báo lỗi',
  { skip: !findChrome() },
  async () => {
    const map = read('city-maps/khu-mau.json');
    const blocks = { 'hem-mau': read('blocks/hem-mau.json') };
    const plan = cityPlan(map, { blocks });
    const byKit = new Map();
    for (const placement of plan.placements) {
      if (!byKit.has(placement.kit)) byKit.set(placement.kit, new Set());
      byKit.get(placement.kit).add(placement.part);
    }
    const server = createServer((request, response) => {
      const pathname = new URL(request.url, 'http://library.test').pathname;
      if (pathname.startsWith('/exported/')) {
        const names = [...(byKit.get(pathname.slice('/exported/'.length, -4)) ?? [])];
        response.setHeader('Content-Type', 'application/json');
        response.end(
          JSON.stringify({
            asset: { version: '2.0' },
            scene: 0,
            scenes: [{ nodes: names.map((_, index) => index) }],
            nodes: names.map((name) => ({ name, mesh: 0 })),
            meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
            materials: [{ name: 'surface' }],
            buffers: [
              {
                byteLength: 36,
                uri: `data:application/octet-stream;base64,${Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer).toString('base64')}`,
              },
            ],
            bufferViews: [{ buffer: 0, byteLength: 36 }],
            accessors: [
              {
                bufferView: 0,
                componentType: 5126,
                count: 3,
                type: 'VEC3',
                min: [0, 0, 0],
                max: [1, 1, 0],
              },
            ],
          }),
        );
        return;
      }
      const file = pathname.startsWith('/vendor/')
        ? resolve(threeRoot, pathname.slice('/vendor/'.length))
        : resolveRequestPath(root, request.url);
      if (!file || !existsSync(file)) {
        response.writeHead(404).end('Map not found');
        return;
      }
      response.setHeader(
        'Content-Type',
        file.endsWith('.js') ? 'text/javascript' : contentTypeOf(file),
      );
      let source = readFileSync(file);
      if (file.endsWith('.html'))
        source = source
          .toString('utf8')
          .replaceAll('https://cdn.jsdelivr.net/npm/three@0.170.0/', '/vendor/')
          .replaceAll('/vendor/build/three.module.min.js', '/vendor/build/three.module.js')
          .replace(/<link\b[^>]*https:\/\/fonts\.[\s\S]*?>/g, '');
      response.end(source);
    });
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    const base = `http://127.0.0.1:${server.address().port}`;
    let browser;
    try {
      browser = await launchChrome({ width: 1280, height: 960 });
      await browser.openPage(`${base}/library/index.html`);
      await browser.waitFor(`!!document.querySelector('#nav a[href="city.html"]')`);
      await browser.evaluate(`document.querySelector('#nav a[href="city.html"]').click()`);
      await browser.waitFor('document.body.dataset.ready === "true"', 30000);
      const summary = await browser.evaluate(
        `({ count: document.querySelector('#city-placement-count').textContent, triangles: document.querySelector('#city-triangle-count').textContent, rows: document.querySelectorAll('#city-components-body tr').length, metrics: window.__cityMetrics() })`,
      );
      assert.equal(Number(summary.count.replaceAll('.', '')), plan.placements.length);
      assert.equal(Number(summary.triangles.replaceAll('.', '')), plan.placements.length);
      assert.equal(
        summary.rows,
        [...byKit.values()].reduce((sum, parts) => sum + parts.size, 0),
      );
      assert.equal(summary.metrics.view, 'top');
      await checkResize(browser);
      await browser.evaluate(
        `const select = document.querySelector('#city-view'); select.value = 'walk'; select.dispatchEvent(new Event('change'));`,
      );
      const before = await browser.evaluate('window.__cityMetrics()');
      assert.equal(before.view, 'walk');
      assert.equal(before.camera[1], 1.65);
      await browser.evaluate(
        `document.querySelector('#city-gl').focus(); window.dispatchEvent(new KeyboardEvent('keydown', {code:'KeyW'}));`,
      );
      await browser.waitFor(
        `Math.hypot(...window.__cityMetrics().camera.map((value, index) => value - ${JSON.stringify(before.camera)}[index])) > 0.05`,
      );
      await browser.evaluate(`window.dispatchEvent(new KeyboardEvent('keyup', {code:'KeyW'}));`);
      const target = await browser.evaluate(
        `(() => { const row = document.querySelector('#city-components-body tr'); return { kit: row.dataset.kit, part: row.dataset.part, href: row.querySelector('a').href }; })()`,
      );
      await browser.evaluate(`document.querySelector('#city-components-body a').click()`);
      await browser.waitFor(
        'location.pathname.endsWith("catalog.html") && document.body.dataset.ready === "true"',
        30000,
      );
      const selection = await browser.evaluate(
        `({ kit: new URLSearchParams(location.search).get('kit'), part: new URLSearchParams(location.search).get('q') })`,
      );
      assert.deepEqual(selection, { kit: target.kit, part: target.part });
      const shown = await browser.evaluate(
        `Array.from(document.querySelectorAll('#catalog article.part')).filter((node) => !node.hidden).map((node) => node.dataset.part)`,
      );
      assert.deepEqual(shown, [target.part]);
      await browser.openPage(`${base}/library/city.html`);
      await browser.waitFor('document.body.dataset.ready === "true"', 30000);
      assert.equal(await browser.evaluate('window.__cityMetrics().active'), true);
      await browser.openPage(`${base}/library/city.html?map=does-not-exist`);
      await browser.waitFor('document.body.dataset.ready === "failed"', 30000);
      const failure = await browser.evaluate(
        `({ error: document.querySelector('#problem').textContent, hidden: document.querySelector('#city-viewer').hidden, resultsHidden: document.querySelector('#city-results').hidden, active: window.__cityMetrics().active })`,
      );
      assert.match(failure.error, /does-not-exist/);
      assert.equal(failure.hidden, true);
      assert.equal(failure.resultsHidden, true);
      assert.equal(failure.active, false);
    } finally {
      await browser?.close();
      await new Promise((done) => server.close(done));
    }
  },
);
