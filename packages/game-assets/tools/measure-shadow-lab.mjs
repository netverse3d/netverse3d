import { launchChrome } from '../../../scripts/browser/cdp.mjs';
import { mkdirSync } from 'node:fs';

const preset = process.argv[2] ?? 'street-night';
const angle = process.argv[3] ?? 'swiftshader';
const asset = process.argv[4] ?? '';
const base = `http://localhost:4173/library/lighting.html?preset=${preset}&bloom=0&fog=0&asset=${encodeURIComponent(asset)}`;
const browser = await launchChrome({ width: 1024, height: 768, angle });
const screenshots = new URL('../../../docs/wiki/engineering/shadows/', import.meta.url);
const captured = new Set();
mkdirSync(screenshots, { recursive: true });

try {
  for (const shadows of [0, 1, 0, 1]) {
    await browser.openPage(`${base}&shadows=${shadows}`);
    await browser.waitFor("document.body.dataset.ready === 'true'", 30000);
    const result = await browser.evaluate(`(async () => {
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
          if (now - start >= 5000) resolve();
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
      const elapsed = (frames.at(-1) - frames[0]) / 1000;
      return { renderer, frames: frames.length, seconds: elapsed, fps: (frames.length - 1) / elapsed };
    })()`);
    if (shadows === 0 && !captured.has(0)) {
      await browser.screenshot(
        new URL(`${preset}-${angle}-${asset ? 'scene-' : ''}shadow-map-off.png`, screenshots),
      );
      captured.add(0);
    }
    if (shadows === 1 && !captured.has(1)) {
      await browser.screenshot(
        new URL(`${preset}-${angle}-${asset ? 'scene-' : ''}shadow-map-on.png`, screenshots),
      );
      captured.add(1);
    }
    console.log(JSON.stringify({ preset, angle, asset, shadows, ...result }));
  }
} finally {
  await browser.close();
}
