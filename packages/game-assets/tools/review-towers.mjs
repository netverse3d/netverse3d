import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { consoleErrorsOf, launchChrome, sleep } from '../../../scripts/browser/cdp.mjs';
import { TOWER_EXAMPLES } from '../runtime/tower-plan.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(process.argv[2] ?? 'tower-review');
const port = Number(process.env.PORT ?? 4173);
const backend = process.env.CHROME_ANGLE ?? 'swiftshader';
const base = `http://127.0.0.1:${port}/library/lab.html`;
const names = ['Tháp 20 tầng trên đế 3 tầng', 'Hai tháp chung khối đế', 'Tháp góc bo'];
const server = spawn(process.execPath, ['tools/serve-library.mjs'], {
  cwd: root,
  env: { ...process.env, PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverError = '';
server.stderr.on('data', (data) => {
  serverError += data;
});
let browser;
const shots = [];
mkdirSync(output, { recursive: true });
try {
  for (let attempt = 0; ; attempt++) {
    if (server.exitCode !== null) throw new Error(serverError || 'Library server exited');
    if (
      await fetch(base)
        .then((response) => response.ok)
        .catch(() => false)
    )
      break;
    if (attempt >= 150) throw new Error('Library server did not start');
    await sleep(100);
  }
  browser = await launchChrome({ width: 1600, height: 1000, angle: backend });
  let loaded = '';
  async function shot(index, label, params = {}) {
    const query = new URLSearchParams({
      set: names[index],
      spin: '0',
      lod: 'near',
      view: 'iso',
      ...params,
    });
    const url = `${base}?${query}`;
    const key = new URLSearchParams(query);
    key.delete('view');
    if (loaded !== key.toString()) {
      await browser.openPage(url);
      loaded = key.toString();
    } else {
      await browser.evaluate(
        `document.querySelector('[data-view="${query.get('view')}"]').click()`,
      );
    }
    await browser.waitFor(
      `window.__labReady === true && window.__towerLabMetrics().selection === ${JSON.stringify(names[index])}`,
    );
    await browser.waitFor('window.__towerLabMetrics().scene.triangles > 0');
    await sleep(150);
    const metrics = await browser.evaluate('window.__towerLabMetrics()');
    assert.equal(metrics.buildings.length, 1);
    const building = metrics.buildings[0];
    assert.equal(building.activeLevel, params.lod === 'far' ? 1 : 0);
    assert.ok(building.visible.triangles > 0 && building.visible.calls > 0);
    assert.deepEqual(building.visible, building.levels[building.activeLevel]);
    if (['pedestrian', 'lobby'].includes(params.view))
      assert.ok(Math.abs(metrics.camera.position[1] - 1.65) < 1e-6);
    const file = `tower-${index + 1}-${label}.png`;
    await browser.screenshot(join(output, file));
    shots.push({ file, url, metrics });
  }
  for (let index = 0; index < TOWER_EXAMPLES.length; index++) {
    for (const view of ['iso', 'front', 'side', 'back', 'top', 'pedestrian', 'lobby']) {
      await shot(index, `gray-${view}`, { look: 'graybox', view });
    }
    await shot(index, 'far', { lod: 'far' });
    await shot(index, 'night', { lighting: 'street-night' });
    await shot(index, 'night-pedestrian', { lighting: 'street-night', view: 'pedestrian' });
  }
  await shot(0, 'turn-00', { look: 'graybox' });
  for (let frame = 1; frame <= 12; frame++) {
    const angle = (frame * Math.PI) / 6;
    const previous = await browser.evaluate('window.__towerLabMetrics().scene.frame');
    await browser.evaluate(`window.__towerLabRotate(${angle})`);
    await browser.waitFor(`window.__towerLabMetrics().scene.frame > ${previous}`);
    const file = `tower-1-turn-${String(frame).padStart(2, '0')}.png`;
    await browser.screenshot(join(output, file));
    shots.push({ file, metrics: await browser.evaluate('window.__towerLabMetrics()') });
  }
  await browser.openPage(
    `${base}?${new URLSearchParams({ set: 'Ba toà nhà tầm trung', spin: '0', lod: 'near' })}`,
  );
  await browser.waitFor(`window.__labReady && window.__towerLabMetrics().buildings.length === 3`);
  const midrise = await browser.evaluate('window.__towerLabMetrics()');
  assert.ok(midrise.buildings.every(({ visible }) => visible.triangles > 0));
  const errors = consoleErrorsOf(browser.stderr);
  assert.deepEqual(errors, []);
  writeFileSync(
    join(output, 'review.json'),
    JSON.stringify({ backend, shots, midrise, errors }, null, 2) + '\n',
  );
  console.log(`${shots.length} ảnh; ba toà và bộ tầm trung mở được; không có lỗi Chrome.`);
} finally {
  await browser?.close();
  server.kill();
}
