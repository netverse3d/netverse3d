import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { cityPlan, mapBounds } from './city-map.mjs';
import { buildDistrict } from './district-scene.mjs';

const map = JSON.parse(readFileSync(new URL('../city-maps/khu-mau.json', import.meta.url)));
const block = JSON.parse(readFileSync(new URL('../blocks/hem-mau.json', import.meta.url)));
const config = JSON.parse(readFileSync(new URL('../assets.config.json', import.meta.url)));
const blocks = { 'hem-mau': block };

function modelsFor(mapData = map) {
  const byKit = new Map();
  const sourceResources = [];
  for (const placement of cityPlan(mapData, { blocks }).placements) {
    if (!byKit.has(placement.kit)) byKit.set(placement.kit, new THREE.Group());
    const scene = byKit.get(placement.kit);
    if (scene.getObjectByName(placement.part)) continue;
    const part = new THREE.Group();
    part.name = placement.part;
    const texture = new THREE.Texture();
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ map: texture });
    material.name = 'surface';
    const resources = { geometry: 0, material: 0, texture: 0, clone: 0 };
    geometry.addEventListener('dispose', () => resources.geometry++);
    material.addEventListener('dispose', () => resources.material++);
    texture.addEventListener('dispose', () => resources.texture++);
    const clone = material.clone.bind(material);
    material.clone = () => {
      const copy = clone();
      copy.addEventListener('dispose', () => resources.clone++);
      return copy;
    };
    part.add(new THREE.Mesh(geometry, material));
    scene.add(part);
    sourceResources.push(resources);
  }
  return { byKit, sourceResources };
}

function loaderFor(byKit, behavior = () => undefined) {
  return {
    async loadAsync(url) {
      const spec = config.kits.find((kit) => url.endsWith(`/${kit.file}`));
      const result = await behavior(spec?.file);
      if (result !== undefined) return result;
      return { scene: byKit.get(spec.file.slice(0, -4)) };
    },
  };
}

test('lắp đúng kế hoạch logic, giới hạn và pending của khu mẫu', async () => {
  const { byKit } = modelsFor();
  const result = await buildDistrict(THREE, map, {
    blocks,
    config,
    base: '/assets',
    loader: loaderFor(byKit),
  });
  assert.deepEqual(result.placements, cityPlan(map, { blocks }).placements);
  assert.deepEqual(result.pendingPlacements, cityPlan(map, { blocks }).pendingPlacements);
  assert.deepEqual(result.bounds, mapBounds(map, { blocks }));
  assert.ok(result.group.children.length > 0);
  result.dispose();
});

test('từ chối cấu trúc thiếu và block không tồn tại trước khi nạp model', async () => {
  const { byKit } = modelsFor();
  let loads = 0;
  const loader = loaderFor(byKit, () => {
    loads++;
  });
  const invalid = structuredClone(map);
  delete invalid.districts[0].roads;
  await assert.rejects(
    buildDistrict(THREE, invalid, { blocks, config, base: '/', loader }),
    /\/districts\/0\/roads/,
  );
  const missing = structuredClone(map);
  missing.districts[0].blocks[0].ref = 'absent';
  await assert.rejects(
    buildDistrict(THREE, missing, { blocks, config, base: '/', loader }),
    /block-missing.*districts\[0\]\.blocks\[0\]\.ref/,
  );
  assert.equal(loads, 0);
});

test('từ chối ràng buộc schema trước khi nạp model', async () => {
  const { byKit } = modelsFor();
  let loads = 0;
  const loader = loaderFor(byKit, () => {
    loads++;
  });
  const cases = [
    { change: (data) => (data.districts[0].junctions[0].signal.green = -1), path: /signal\/green/ },
    {
      change: (data) => (data.districts[0].roads[0].lanes = { forward: 5, backward: 0 }),
      path: /lanes\/forward/,
    },
    {
      change: (data) => (data.districts[0].junctions[0].arms[0].crossing = 'yes'),
      path: /arms\/0\/crossing/,
    },
  ];
  for (const { change, path } of cases) {
    const invalid = structuredClone(map);
    change(invalid);
    await assert.rejects(
      buildDistrict(THREE, invalid, { blocks, config, base: '/', loader }),
      path,
    );
  }
  assert.equal(loads, 0);
});

test('từ chối bộ có part không tồn tại và không trả khu lắp dở', async () => {
  const { byKit } = modelsFor();
  const first = byKit.values().next().value;
  first.remove(first.children[0]);
  await assert.rejects(
    buildDistrict(THREE, map, {
      blocks,
      config,
      base: '/assets',
      loader: loaderFor(byKit),
    }),
    /Missing model part/,
  );
});

test('lỗi tải một model bắt buộc không công bố cảnh thành công', async () => {
  const { byKit } = modelsFor();
  let calls = 0;
  await assert.rejects(
    buildDistrict(THREE, map, {
      blocks,
      config,
      base: '/assets',
      loader: loaderFor(byKit, () => {
        calls++;
        if (calls === 2) throw new Error('parse failed');
      }),
    }),
    /Failed to load model.*parse failed/,
  );
  assert.ok(calls > 1);
});

test('lỗi parse sau model thành công dọn nguồn riêng đã nạp', async () => {
  const { byKit, sourceResources } = modelsFor();
  let calls = 0;
  await assert.rejects(
    buildDistrict(THREE, map, {
      blocks,
      config,
      base: '/assets',
      ownsLoadedModels: true,
      loader: loaderFor(byKit, () => {
        calls++;
        if (calls === 2) throw new Error('parse failed');
      }),
    }),
    /Failed to load model.*parse failed/,
  );
  assert.ok(sourceResources.some((item) => item.geometry === 1));
  assert.ok(
    sourceResources.every((item) => item.geometry <= 1 && item.material <= 1 && item.texture <= 1),
  );
});

test('lỗi parse chờ model về muộn rồi dọn toàn bộ nguồn riêng', async () => {
  const { byKit, sourceResources } = modelsFor();
  let calls = 0;
  let releaseLate;
  const build = buildDistrict(THREE, map, {
    blocks,
    config,
    base: '/assets',
    ownsLoadedModels: true,
    loader: loaderFor(byKit, () => {
      calls++;
      if (calls === 2) throw new Error('parse failed');
      if (calls === 3) return new Promise((resolve) => (releaseLate = resolve));
    }),
  });
  await Promise.resolve();
  assert.equal(typeof releaseLate, 'function');
  releaseLate(undefined);
  await assert.rejects(build, /Failed to load model.*parse failed/);
  assert.ok(sourceResources.some((item) => item.geometry === 1));
  assert.ok(
    sourceResources.every((item) => item.geometry <= 1 && item.material <= 1 && item.texture <= 1),
  );
});

test('hủy trong lúc tải không công bố kết quả hoàn thành muộn', async () => {
  const { byKit, sourceResources } = modelsFor();
  const controller = new AbortController();
  const pending = [];
  const loader = loaderFor(byKit, () => new Promise((resolve) => pending.push(resolve)));
  const build = buildDistrict(THREE, map, {
    blocks,
    config,
    base: '/assets',
    loader,
    signal: controller.signal,
    ownsLoadedModels: true,
  });
  await Promise.resolve();
  controller.abort(new Error('cancelled'));
  await assert.rejects(build, /cancelled/);
  for (const resolve of pending) resolve(undefined);
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(
    sourceResources.every(
      (item) => item.geometry === 1 && item.material === 1 && item.texture === 1,
    ),
  );
  await assert.rejects(
    buildDistrict(THREE, map, {
      blocks,
      config,
      base: '/assets',
      loader,
      signal: controller.signal,
    }),
    /cancelled/,
  );
});

test('nguồn do builder nạp được dọn cùng handle, kể cả texture', async () => {
  const { byKit, sourceResources } = modelsFor();
  const handle = await buildDistrict(THREE, map, {
    blocks,
    config,
    base: '/assets',
    loader: loaderFor(byKit),
    ownsLoadedModels: true,
  });
  handle.dispose();
  handle.dispose();
  assert.ok(
    sourceResources.every(
      (item) => item.geometry === 1 && item.material === 1 && item.texture === 1,
    ),
  );
});

test('dispose lặp chỉ dọn material riêng, giữ geometry và texture chung cho khu khác', async () => {
  const { byKit, sourceResources } = modelsFor();
  const loader = loaderFor(byKit);
  const first = await buildDistrict(THREE, map, { blocks, config, base: '/assets', loader });
  const second = await buildDistrict(THREE, map, { blocks, config, base: '/assets', loader });
  first.dispose();
  first.dispose();
  assert.ok(second.group.children.length > 0);
  assert.ok(sourceResources.some((item) => item.clone > 0));
  assert.ok(
    sourceResources.every(
      (item) => item.geometry === 0 && item.material === 0 && item.texture === 0,
    ),
  );
  second.dispose();
  assert.ok(
    sourceResources.every(
      (item) => item.geometry === 0 && item.material === 0 && item.texture === 0,
    ),
  );
});
