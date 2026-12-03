import { launchChrome } from '../../../scripts/browser/cdp.mjs';
import { mkdirSync } from 'node:fs';

const preset = process.argv[2] ?? 'street-night';
const angle = process.argv[3] ?? 'swiftshader';
const asset = process.argv[4] ?? '';
const base = `http://localhost:4173/library/lighting.html?preset=${preset}&bloom=0&fog=0&asset=${encodeURIComponent(asset)}`;
const TECHNIQUES = {
  'shadow-off': '&shadows=0&contact=none',
  'contact-disc': '&shadows=0&contact=disc',
  'contact-depth': '&shadows=0&contact=depth',
  'shadow-map': '&shadows=1&contact=none',
};
const browser = await launchChrome({ width: 1024, height: 768, angle });
const screenshots = new URL('../../../docs/wiki/engineering/shadows/', import.meta.url);
const assetName = asset
  .replace(/\.glb:?/, '-')
  .replace(/[^a-z0-9_-]/gi, '')
  .replace(/-$/, '');
const captured = new Set();
mkdirSync(screenshots, { recursive: true });

try {
  for (const round of [1, 2]) {
    for (const [technique, query] of Object.entries(TECHNIQUES)) {
      await browser.openPage(`${base}${query}`);
      await browser.waitFor("document.body.dataset.ready === 'true'", 30000);
      await browser.evaluate(`void (async () => {
        const canvas = document.querySelector('canvas');
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unavailable';
        await new Promise(resolve => setTimeout(resolve, 2000));
        const frames = [];
        const start = performance.now();
        await new Promise(resolve => {
          function frame(now) {
            frames.push(now);
            if (now - start >= 10000) resolve();
            else requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        });
        const gaps = frames.slice(1).map((now, index) => now - frames[index]).sort((a, b) => a - b);
        const elapsed = (frames.at(-1) - frames[0]) / 1000;
        window.shadowLabResult = {
          renderer,
          frames: frames.length,
          seconds: elapsed,
          fps: (frames.length - 1) / elapsed,
          median: gaps[Math.floor(gaps.length / 2)],
          p95: gaps[Math.ceil(gaps.length * 0.95) - 1],
        };
      })()`);
      await browser.waitFor('window.shadowLabResult', 30000);
      const result = await browser.evaluate('window.shadowLabResult');
      if (!captured.has(technique)) {
        await browser.screenshot(
          new URL(
            `${preset}-${angle}-${assetName ? `${assetName}-` : ''}${technique}.png`,
            screenshots,
          ),
        );
        captured.add(technique);
      }
      console.log(JSON.stringify({ preset, angle, asset, technique, round, ...result }));
    }
  }
} finally {
  await browser.close();
}
