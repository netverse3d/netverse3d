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
import { districtValidatorsSource } from './district-validators.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const threeRoot = dirname(dirname(require.resolve('three')));
const read = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));

test('validator đã sinh khớp schema gốc và không cần module Node lúc chạy', async () => {
  const source = readFileSync(join(root, 'runtime/generated/district-validators.mjs'), 'utf8');
  assert.equal(source, await districtValidatorsSource());
  assert.doesNotMatch(source, /\brequire\s*\(|\bimport\s/);
});

test(
  'browser nạp builder qua HTTP, dựng bằng GLTFLoader mặc định và từ chối block lỗi',
  { skip: !findChrome() },
  async () => {
    const map = read('city-maps/khu-mau.json');
    const blocks = { 'hem-mau': read('blocks/hem-mau.json') };
    const config = read('assets.config.json');
    const byKit = new Map();
    for (const placement of cityPlan(map, { blocks }).placements) {
      if (!byKit.has(placement.kit)) byKit.set(placement.kit, new Set());
      byKit.get(placement.kit).add(placement.part);
    }
    let loads = 0;
    const server = createServer((request, response) => {
      if (request.url === '/probe') {
        response.setHeader('Content-Type', 'text/html');
        response.end(
          '<script type="importmap">{"imports":{"three":"/vendor/build/three.module.js","three/addons/":"/vendor/examples/jsm/"}}</script>',
        );
        return;
      }
      if (request.url.startsWith('/exported/')) {
        const kit = request.url.slice('/exported/'.length, -4);
        const names = [...(byKit.get(kit) ?? [])];
        loads++;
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
      const file = request.url.startsWith('/vendor/')
        ? resolve(threeRoot, request.url.slice('/vendor/'.length))
        : resolveRequestPath(root, request.url);
      if (!file || !existsSync(file)) {
        response.writeHead(404).end();
        return;
      }
      response.setHeader(
        'Content-Type',
        file.endsWith('.js') ? 'text/javascript' : contentTypeOf(file),
      );
      response.end(readFileSync(file));
    });
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    let browser;
    try {
      browser = await launchChrome({ width: 800, height: 600 });
      await browser.openPage(`http://127.0.0.1:${server.address().port}/probe`);
      await browser.waitFor('document.readyState === "complete"');
      const result = await browser.evaluate(`(async () => {
      try {
        const { buildDistrict } = await import('/runtime/district-scene.mjs');
        const THREE = await import('three');
        const map = ${JSON.stringify(map)}, blocks = ${JSON.stringify(blocks)}, config = ${JSON.stringify(config)};
        const handle = await buildDistrict(THREE, map, { blocks, config, base: '' });
        const count = handle.placements.length;
        let finite = true;
        handle.group.traverse(object => { if (object.isInstancedMesh) finite &&= [...object.instanceMatrix.array].every(Number.isFinite); });
        handle.dispose(); handle.dispose();
        blocks['hem-mau'].props[0].at[0] = 'oops';
        let invalid;
        try { await buildDistrict(THREE, map, { blocks, config, base: '' }); } catch(error) { invalid = String(error); }
        return { count, finite, invalid, children: handle.group.children.length };
      } catch(error) { return { error: String(error) }; }
    })()`);
      assert.equal(result.error, undefined);
      assert.equal(result.count, cityPlan(map, { blocks }).placements.length);
      assert.equal(result.finite, true);
      assert.equal(result.children, 0);
      assert.match(result.invalid, /hem-mau.*props\/0\/at\/0/);
      assert.equal(loads, byKit.size);
    } finally {
      await browser?.close();
      await new Promise((done) => server.close(done));
    }
  },
);
