import { createReadStream, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { launchChrome } from '../../../scripts/browser/cdp.mjs';
import { contentTypeOf, resolveRequestPath } from './library-files.mjs';
import { loadAvatarCatalog } from './avatar-catalog.mjs';
import { loadConfig } from './lib.mjs';

async function previewInBrowser(window, document) {
  const THREE = await import('three');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { clone } = await import('three/addons/utils/SkeletonUtils.js');
  const { createActorLook } = await import('../runtime/actor-look.mjs');
  const { studioLights } = await import('../library/shared/studio.mjs');
  const catalog = await (await fetch('../avatar-catalog.json')).json();
  const loader = new GLTFLoader();
  const [model, animation] = await Promise.all([
    loader.loadAsync(`../exported/${catalog.model}`),
    loader.loadAsync(`../exported/${catalog.animationModel}`),
  ]);
  const canvas = document.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(1000, 700, false);
  const scene = new THREE.Scene();
  const lighting = studioLights(THREE, scene, renderer);
  const camera = new THREE.PerspectiveCamera(30, 1000 / 700, 0.05, 30);
  let figures = [];
  window.avatarPreview = (ids, clipName = 'idle', focus = 'full', title = '') => {
    for (const figure of figures) {
      scene.remove(figure.root);
      figure.mixer.stopAllAction();
      const resources = new Set();
      figure.root.traverse((node) => {
        if (!node.isMesh) return;
        resources.add(node.material);
        if (node.material.map) resources.add(node.material.map);
        if (node.skeleton) resources.add(node.skeleton);
      });
      for (const resource of resources) resource.dispose();
    }
    figures = [];
    const selected = new Map(
      ids
        .map((id) => catalog.items.find((item) => item.id === id))
        .map((item) => [item.slot, item]),
    );
    const visible = new Set([catalog.base.skin]);
    for (const [slot, spec] of Object.entries(catalog.slots)) {
      const item = selected.get(slot);
      if (item) visible.add(item.mesh);
      else if (spec.base) visible.add(spec.base);
    }
    for (const item of selected.values())
      for (const slot of item.coveredSlots ?? []) {
        const covered = selected.get(slot);
        if (covered) visible.delete(covered.mesh);
      }
    const targets = {
      full: [0.82, 4.6, 0.82],
      hair: [1.4, 2.25, 0.52],
      upper: [0.92, 2.8, 0.64],
      lower: [0.47, 2.6, 0.58],
      footwear: [0.16, 1.65, 0.37],
      accessory: [1.12, 3.6, 0.75],
    };
    const [height, distance, spacing] = targets[focus];
    for (const [index, yaw] of [0, Math.PI / 2, Math.PI].entries()) {
      const root = clone(model.scene);
      const look = createActorLook(THREE);
      look.dress(root);
      for (const name of [
        ...Object.values(catalog.base).filter(
          (value) => typeof value === 'string' && value.startsWith('base_'),
        ),
        ...catalog.items.map((item) => item.mesh),
      ]) {
        const object = root.getObjectByName(name);
        object.visible = visible.has(name);
        const item = catalog.items.find(
          (entry) => entry.mesh === name && selected.get(entry.slot) === entry,
        );
        if (item)
          object.traverse((node) => {
            if (!node.isMesh || !item.colorMaterials.includes(node.userData.source.name)) return;
            node.material = node.material.clone();
            node.material.color.set(catalog.colors.find((color) => color.id === 'violet').hex);
          });
      }
      const mixer = new THREE.AnimationMixer(root);
      const clip = animation.animations.find((entry) => entry.name === clipName);
      mixer.clipAction(clip).play();
      mixer.setTime(clip.duration * 0.25);
      root.position.x = (index - 1) * spacing;
      root.rotation.y = yaw;
      scene.add(root);
      root.updateMatrixWorld(true);
      figures.push({ root, mixer });
    }
    camera.position.set(0, height + 0.05, distance);
    camera.lookAt(0, height, 0);
    document.querySelector('h1').textContent = title;
    document.querySelector('p').textContent =
      `${clipName} · Trước / Hông / Sau · GLB thật, bộ xương và clip dùng chung`;
    renderer.render(scene, camera);
    return {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      selected: [...visible],
    };
  };
  window.avatarPreview([], 'idle', 'full', 'Lớp cơ bản — không dùng đồ tuỳ chỉnh');
  window.__avatarPreviewReady = true;
  window.addEventListener(
    'pagehide',
    () => {
      lighting.dispose?.();
      renderer.dispose();
    },
    { once: true },
  );
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, 'library/avatar-wardrobe');
mkdirSync(output, { recursive: true });
const config = loadConfig(root);
const catalog = loadAvatarCatalog(root, config);
const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><style>body{margin:0;background:#141026;color:#eee;font:16px system-ui}h1{font-size:22px;margin:12px 24px 4px}p{margin:0 24px 12px;color:#bcb4ce}canvas{display:block}</style><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script><h1></h1><p></p><canvas></canvas><script type="module">(${previewInBrowser.toString()})(globalThis,globalThis.document).catch(error=>{console.error(error);window.__avatarPreviewError=error.message})</script></html>`;
const server = createServer((request, response) => {
  if (request.url === '/tools/avatar-preview.html') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
    return;
  }
  const file = resolveRequestPath(root, request.url);
  if (!file || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'Content-Type': contentTypeOf(file) });
  createReadStream(file).pipe(response);
});
let browser;
try {
  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', done);
  });
  browser = await launchChrome({ width: 1000, height: 790 });
  await browser.openPage(`http://127.0.0.1:${server.address().port}/tools/avatar-preview.html`);
  await browser.waitFor('window.__avatarPreviewReady || window.__avatarPreviewError', 90000);
  const error = await browser.evaluate('window.__avatarPreviewError');
  if (error) throw new Error(error);
  const records = [];
  const capture = async (filename, ids, clip, focus, title) => {
    const metrics = await browser.evaluate(
      `window.avatarPreview(${JSON.stringify(ids)},${JSON.stringify(clip)},${JSON.stringify(focus)},${JSON.stringify(title)})`,
    );
    await browser.screenshot(join(output, filename));
    records.push({ filename, ids, clip, metrics });
  };
  await capture('basic.png', [], 'idle', 'full', 'Lớp cơ bản — không dùng đồ tuỳ chỉnh');
  for (const item of catalog.items)
    await capture(`${item.id}.png`, [item.id], 'idle', item.slot, item.name);
  for (let index = 0; index < 5; index++) {
    const ids = Object.keys(catalog.slots).map(
      (slot) => catalog.items.filter((item) => item.slot === slot)[index].id,
    );
    for (const clip of ['idle', 'walk', 'sit_idle'])
      await capture(
        `outfit-${index + 1}-${clip}.png`,
        ids,
        clip,
        'full',
        `Tổ hợp ${index + 1} — ${clip}`,
      );
  }
  const report = join(output, 'inspection.json');
  writeFileSync(
    report,
    await format(JSON.stringify(records), { ...(await resolveConfig(report)), filepath: report }),
  );
  console.log(`Rendered ${records.length} avatar evidence images in ${output}`);
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
}
