import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { citySelection, cityStatistics, componentHref } from '../library/shared/city-data.mjs';
import { createCitySession } from '../library/shared/city-session.mjs';
import { createCityLoader } from '../library/shared/city-loader.mjs';
import { cityPlan } from '../runtime/city-map.mjs';
import { CITY_PERFORMANCE_BUDGET } from '../runtime/performance-budget.mjs';

const sections = [
  { id: 'street', href: 'catalog.html?section=street', kits: ['first.glb'] },
  { id: 'rooms', href: 'catalog.html?section=rooms', kits: ['second.glb'] },
];
const config = { kits: [{ file: 'first.glb' }, { file: 'second.glb' }] };

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

function loaderFixture() {
  const map = read('../city-maps/khu-mau.json');
  const blocks = { 'hem-mau': read('../blocks/hem-mau.json') };
  const assets = read('../assets.config.json');
  const catalog = read('../library/shared/sections.json');
  const models = new Map(),
    resources = [];
  for (const item of cityPlan(map, { blocks }).placements) {
    if (!models.has(item.kit)) models.set(item.kit, { scene: new THREE.Group() });
    const scene = models.get(item.kit).scene;
    if (scene.getObjectByName(item.part)) continue;
    const source = part(item.part, 1);
    source.children[0].material.name = 'surface';
    const resource = { disposed: 0 };
    source.children[0].geometry.addEventListener('dispose', () => resource.disposed++);
    resources.push(resource);
    scene.add(source);
  }
  const options = {
    THREE,
    config: assets,
    sections: catalog,
    base: '/assets',
    ownsLoadedModels: true,
    async readJson(url) {
      if (url === '/assets/city-maps/khu-mau.json') return structuredClone(map);
      if (url === '/assets/blocks/hem-mau.json') return structuredClone(blocks['hem-mau']);
      throw new Error(`Map not found: ${url}`);
    },
    createLoader: () => ({
      loadAsync: async (url) => models.get(url.split('/').at(-1).slice(0, -4)),
    }),
  };
  return { map, blocks, assets, models, resources, options };
}

function part(name, triangles) {
  const group = new THREE.Group();
  group.name = name;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(new Float32Array(triangles * 9), 3),
  );
  group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
  return group;
}

test('thống kê phân biệt bộ, đếm placement lặp và nhân tam giác GLB thay vì số draw call', () => {
  const models = new Map(
    ['first', 'second'].map((name, index) => {
      const scene = new THREE.Group();
      scene.add(part('tree_a', index + 2));
      return [name, { scene }];
    }),
  );
  const pending = { kit: 'later', part: 'tower_a', slot: 'tower', issue: 99 };
  const handle = {
    placements: [
      { kit: 'first', part: 'tree_a', slot: 'tree' },
      { kit: 'first', part: 'tree_a', slot: 'tree' },
      { kit: 'second', part: 'tree_a', slot: 'tree' },
    ],
    pendingPlacements: [pending],
  };
  const stats = cityStatistics(handle, { districts: [{}, {}] }, { config, sections, models });
  assert.deepEqual(
    stats.components.map(({ kit, count, triangles, totalTriangles }) => ({
      kit,
      count,
      triangles,
      totalTriangles,
    })),
    [
      { kit: 'first', count: 2, triangles: 2, totalTriangles: 4 },
      { kit: 'second', count: 1, triangles: 3, totalTriangles: 3 },
    ],
  );
  assert.equal(stats.placements, 3);
  assert.equal(stats.triangles, 7);
  assert.equal(stats.budget.total, CITY_PERFORMANCE_BUDGET.zoneTriangles * 2);
  assert.deepEqual(stats.pending, [pending]);
  assert.notEqual(stats.pending[0], pending);
  for (const row of stats.components) {
    const url = new URL(row.href, 'https://library.test/');
    assert.equal(url.searchParams.get('kit'), `${row.kit}.glb`);
    assert.equal(url.searchParams.get('q'), 'tree_a');
  }
});

test('liên kết giữ đúng mục và bộ khi cùng tên món xuất hiện ở hai bộ', () => {
  assert.equal(
    componentHref(sections, 'first.glb', 'tree_a'),
    'catalog.html?section=street&kit=first.glb&q=tree_a',
  );
  assert.equal(
    componentHref(sections, 'second.glb', 'tree_a'),
    'catalog.html?section=rooms&kit=second.glb&q=tree_a',
  );
  assert.throws(() => componentHref(sections, 'unknown.glb', 'tree_a'), /No catalog entry/);
});

test('địa chỉ giữ map lạ để báo lỗi rõ, không lặng lẽ đổi sang khu mẫu', () => {
  const maps = [{ id: 'khu-mau' }];
  assert.deepEqual(citySelection('?map=khong-co&view=walk', maps), {
    mapId: 'khong-co',
    view: 'walk',
  });
  assert.deepEqual(citySelection('', maps), { mapId: 'khu-mau', view: 'top' });
});

function deferred() {
  let resolve, reject;
  const promise = new Promise((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

function district(name) {
  const handle = {
    disposed: 0,
    dispose() {
      this.disposed++;
    },
  };
  return { handle, map: { name }, statistics: {} };
}

test('đổi map hủy lần tải cũ, dọn handle muộn và không để kết quả cũ thay khu mới', async () => {
  const requests = new Map(),
    states = [];
  const session = createCitySession({
    load(id, signal) {
      const item = { ...deferred(), signal };
      requests.set(id, item);
      return item.promise;
    },
    onState: (state) => states.push(state),
  });
  const first = session.open('first');
  const second = session.open('second');
  assert.equal(requests.get('first').signal.aborted, true);
  const latest = district('second');
  requests.get('second').resolve(latest);
  assert.equal((await second).status, 'ready');
  const late = district('first');
  requests.get('first').resolve(late);
  assert.equal((await first).status, 'superseded');
  assert.equal(late.handle.disposed, 1);
  assert.equal(latest.handle.disposed, 0);
  assert.deepEqual(
    states.filter((state) => state.status === 'ready').map((state) => state.id),
    ['second'],
  );
  session.dispose();
  session.dispose();
  assert.equal(latest.handle.disposed, 1);
});

test('rời viewer khi đang tải không công bố khu muộn; mở lại được sau khi đóng', async () => {
  const pending = deferred(),
    states = [];
  let calls = 0;
  const session = createCitySession({
    load: () => (++calls === 1 ? pending.promise : Promise.resolve(district('again'))),
    onState: (state) => states.push(state),
  });
  const opening = session.open('first');
  session.close();
  const late = district('late');
  pending.resolve(late);
  await opening;
  assert.equal(late.handle.disposed, 1);
  assert.equal(states.filter((state) => state.status === 'ready').length, 0);
  assert.equal((await session.open('again')).status, 'ready');
  session.dispose();
});

for (const reason of ['Map not found', 'Unregistered component', 'Required model failed']) {
  test(`lỗi ${reason} dọn khu trước và không hiện cảnh một phần như thành công`, async () => {
    const previous = district('before'),
      states = [];
    let calls = 0;
    const session = createCitySession({
      load: async () => {
        if (++calls === 1) return previous;
        throw new Error(reason);
      },
      onState: (state) => states.push(state),
    });
    await session.open('before');
    assert.equal((await session.open('broken')).status, 'error');
    assert.equal(previous.handle.disposed, 1);
    assert.equal(states.at(-1).status, 'error');
    assert.equal(states.at(-1).error.message, reason);
    assert.equal(states.filter((state) => state.status === 'ready').length, 1);
    session.dispose();
    assert.equal(previous.handle.disposed, 1);
  });
}

test('loader thật báo lỗi map vắng, component chưa đăng ký và model bắt buộc hỏng', async () => {
  const missing = loaderFixture();
  await assert.rejects(
    createCityLoader(missing.options)('missing', new AbortController().signal),
    /Map not found/,
  );
  const unregistered = loaderFixture();
  unregistered.blocks['hem-mau'].variants.sidewalk = 'z';
  await assert.rejects(
    createCityLoader(unregistered.options)('khu-mau', new AbortController().signal),
    /unregistered/,
  );
  const broken = loaderFixture();
  let calls = 0;
  const source = broken.options.createLoader();
  broken.options.createLoader = () => ({
    async loadAsync(url) {
      if (++calls === 2) throw new Error('Model failed');
      return source.loadAsync(url);
    },
  });
  await assert.rejects(
    createCityLoader(broken.options)('khu-mau', new AbortController().signal),
    /Failed to load model.*Model failed/,
  );
  assert.ok(broken.resources.some((resource) => resource.disposed === 1));
});

test('pending hợp lệ đi qua builder và thống kê, không cộng vào phần đã dựng', async () => {
  const fixture = loaderFixture();
  const slot = 'tower_podium_corner';
  const kit = fixture.assets.kits.find((item) => item.file === 'tower-parts.glb');
  delete kit.slots[slot];
  fixture.map.pending = [{ kit: 'tower-parts', slot, variant: 'a', issue: 251 }];
  const result = await createCityLoader(fixture.options)('khu-mau', new AbortController().signal);
  const plan = cityPlan(fixture.map, { blocks: fixture.blocks });
  assert.ok(plan.pendingPlacements.length > 0);
  assert.deepEqual(result.statistics.pending, result.handle.pendingPlacements);
  assert.deepEqual(result.statistics.pending, plan.pendingPlacements);
  assert.equal(result.statistics.placements, plan.placements.length);
  assert.equal(result.statistics.triangles, plan.placements.length);
  assert.equal(
    result.statistics.components.some((item) => item.part === `${slot}_a`),
    false,
  );
  result.handle.dispose();
});

test('đóng session không dọn nguồn mượn mà consumer khác vẫn dùng', async () => {
  const fixture = loaderFixture();
  const load = createCityLoader({ ...fixture.options, ownsLoadedModels: false });
  const other = await load('khu-mau', new AbortController().signal);
  const session = createCitySession({ load, onState() {} });
  await session.open('khu-mau');
  session.close();
  assert.ok(other.handle.group.children.length > 0);
  assert.ok(fixture.resources.every((item) => item.disposed === 0));
  await session.open('khu-mau');
  session.dispose();
  other.handle.dispose();
  assert.ok(fixture.resources.every((item) => item.disposed === 0));
});

test('loader dọn cả nguồn đến muộn khi đổi map trong lúc tải model', async () => {
  const fixture = loaderFixture();
  const gate = deferred();
  const original = fixture.options.createLoader();
  fixture.options.createLoader = () => ({
    async loadAsync(url) {
      await gate.promise;
      return original.loadAsync(url);
    },
  });
  const controller = new AbortController();
  const request = createCityLoader(fixture.options)('khu-mau', controller.signal);
  await new Promise((done) => setImmediate(done));
  controller.abort();
  await assert.rejects(request, /abort/i);
  gate.resolve();
  await new Promise((done) => setImmediate(done));
  assert.ok(fixture.resources.every((item) => item.disposed === 1));
});

test('lỗi thống kê sau khi dựng dọn handle và các nguồn do viewer sở hữu', async () => {
  const fixture = loaderFixture();
  fixture.options.sections = [];
  await assert.rejects(
    createCityLoader(fixture.options)('khu-mau', new AbortController().signal),
    /No catalog entry/,
  );
  assert.ok(fixture.resources.every((resource) => resource.disposed === 1));
});
