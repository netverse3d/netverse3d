import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { kitAnchors } from '../runtime/shop-look.mjs';
import { MIDRISE_EXAMPLES, TOWER_EXAMPLES, towerPlan } from '../runtime/tower-plan.mjs';
import { coplanarOverlaps, partTriangles, placeTriangles } from './coplanar.mjs';
import { checkModel, isLfsPointer, loadConfig, readGlb, readGlbBinary } from './lib.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function labSets() {
  const html = readFileSync(join(ROOT, 'library/lab.html'), 'utf8');
  const match = html.match(/const SETS = (\{[\s\S]*?\n {6}\});/);
  assert.ok(match, 'SETS not found in library/lab.html');
  return new Function(
    'PARK_EXHIBIT',
    'VACANT_PLOT_EXHIBIT',
    'ALLEY_PROPS_EXHIBIT',
    'TOWER_EXAMPLES',
    'towerPlan',
    'MIDRISE_EXAMPLES',
    `return ${match[1]}`,
  )([], [], [], TOWER_EXAMPLES, towerPlan, MIDRISE_EXAMPLES);
}

function expectedKit(config, kit) {
  return {
    file: kit.file,
    kit: true,
    lightmap: kit.lightmap === true,
    meshes: Object.fromEntries(
      Object.entries(kit.slots).flatMap(([slot, spec]) =>
        spec.variants.map((variant) => [`${slot}_${variant}`, spec.maxTriangles]),
      ),
    ),
    attributes: Object.fromEntries(
      Object.entries(kit.slots).flatMap(([slot, spec]) =>
        spec.variants.map((variant) => [`${slot}_${variant}`, ['TEXCOORD_1']]),
      ),
    ),
    anchors: Object.fromEntries(
      Object.entries(kit.slots).flatMap(([slot, spec]) =>
        spec.variants.map((variant) => [`${slot}_${variant}`, spec.anchors ?? []]),
      ),
    ),
    sizes: Object.fromEntries(
      Object.entries(kit.slots).flatMap(([slot, spec]) =>
        spec.variants.map((variant) => [`${slot}_${variant}`, spec.size]),
      ),
    ),
    grids: Object.fromEntries(
      Object.entries(kit.slots).flatMap(([slot, spec]) =>
        spec.variants.map((variant) => [`${slot}_${variant}`, spec.grid]),
      ),
    ),
    palette: config.palette,
  };
}

function overlapsWalkingArea(anchor, area) {
  const [x, , z] = anchor.position;
  const [sx, , sz] = anchor.scale;
  return (
    x - sx < area.xMax - 0.001 &&
    x + sx > area.xMin + 0.001 &&
    z - sz < area.zMax - 0.001 &&
    z + sz > area.zMin + 0.001
  );
}

function pythonTuple(source, name) {
  const match = source.match(new RegExp(`^${name} = \\(([^)]+)\\)`, 'm'));
  assert.ok(match, `${name} missing`);
  return match[1].split(',').map(Number).filter(Number.isFinite);
}

function pythonNumber(source, name) {
  const match = source.match(new RegExp(`^${name} = (-?\\d+(?:\\.\\d+)?)`, 'm'));
  assert.ok(match, `${name} missing`);
  return Number(match[1]);
}

test('bộ sông đăng ký đúng bảy ô và tên Cầu Cánh Buồm', () => {
  const config = loadConfig(ROOT);
  const kit = config.kits.find((entry) => entry.file === 'river-parts.glb');
  const text = JSON.parse(readFileSync(join(ROOT, 'library/shared/text.json'), 'utf8'));
  assert.ok(kit);
  assert.deepEqual(Object.keys(kit.slots), [
    'water',
    'quay',
    'quaystep',
    'pier',
    'deck',
    'pylon',
    'ramp',
  ]);
  assert.equal(text.parts.slots.deck, 'Cầu Cánh Buồm');
  assert.equal(text.parts.slots.bridge, 'Cầu Cánh Buồm');
});

test('hộp va chạm không phủ làn đi bộ của cầu, đoạn dẫn và bậc bến', (context) => {
  const path = join(ROOT, 'exported/river-parts.glb');
  assert.ok(existsSync(path));
  const buffer = readFileSync(path);
  if (isLfsPointer(buffer)) return context.skip('river-parts.glb chưa tải nội dung LFS');
  const anchors = kitAnchors(readGlb(buffer));
  const areas = {
    deck_a: [
      { xMin: -7.9, xMax: 7.9, zMin: -6.56, zMax: -0.64 },
      { xMin: -7.9, xMax: 7.9, zMin: 0.64, zMax: 6.56 },
    ],
    pylon_a: [
      { xMin: -7.9, xMax: 7.9, zMin: -6.56, zMax: -0.64 },
      { xMin: -7.9, xMax: 7.9, zMin: 0.64, zMax: 6.56 },
    ],
    quaystep_a: [{ xMin: -1.48, xMax: 1.48, zMin: -1.7, zMax: 1.1 }],
  };
  for (const [part, walkingAreas] of Object.entries(areas)) {
    const boxes = Object.entries(anchors[part] ?? {}).filter(([name]) =>
      name.startsWith('collision_'),
    );
    assert.ok(boxes.length > 0, `${part} thiếu hộp va chạm`);
    for (const [name, anchor] of boxes) {
      for (const area of walkingAreas) {
        assert.equal(overlapsWalkingArea(anchor, area), false, `${part}:${name} phủ lối đi`);
      }
    }
  }

  const rampBoxes = Object.entries(anchors.ramp_a ?? {}).filter(([name]) =>
    name.startsWith('collision_'),
  );
  assert.equal(rampBoxes.length, 8);
  for (const [name, anchor] of rampBoxes) {
    const [x, , z] = anchor.position;
    const [, , sz] = anchor.scale;
    const outerEdge = 6 + ((x + 8) / 16) * 0.6;
    assert.ok(Math.abs(Math.abs(z) - outerEdge) < 0.001, `${name} lệch trụ lan can`);
    assert.ok(Math.abs(z) - sz >= outerEdge - 0.041, `${name} phủ lối đi dốc`);
  }
});

test('một trụ nghiêng đứng trong khe giữa và không lấn làn dưới cao độ lan can', (context) => {
  const buffer = readFileSync(join(ROOT, 'exported/river-parts.glb'));
  if (isLfsPointer(buffer)) return context.skip('river-parts.glb chưa tải nội dung LFS');
  const gltf = readGlb(buffer);
  const points = partTriangles(gltf, readGlbBinary(buffer), 'pylon_a')
    .flat()
    .filter(([, y]) => y < 2.4);
  assert.ok(points.length > 0);
  assert.ok(points.every(([, , z]) => Math.abs(z) <= 0.61));
});

test('dây văng nằm trong mặt phẳng giữa, neo nhịp chính đều và có cáp cân bằng', () => {
  const source = readFileSync(join(ROOT, 'pipeline/hero_river.py'), 'utf8');
  const anchors = pythonTuple(source, 'MAIN_STAY_ANCHORS');
  const backAnchors = pythonTuple(source, 'BACK_STAY_ANCHORS');
  const heights = pythonTuple(source, 'MAIN_STAY_HEIGHTS');
  const steps = anchors.slice(1).map((value, index) => value - anchors[index]);
  const backSteps = backAnchors.slice(1).map((value, index) => value - backAnchors[index]);
  assert.deepEqual(anchors, [1.5, 3.5, 5.5, 7.5]);
  assert.deepEqual(steps, [2, 2, 2]);
  assert.equal(heights.length, anchors.length);
  assert.deepEqual(
    backSteps.map((value) => Number(value.toFixed(3))),
    [0.3, 0.3, 0.3],
  );
  assert.ok(
    Math.abs(backAnchors.reduce((sum, value) => sum + value, 0) / backAnchors.length + 7.5) < 1e-9,
  );
  assert.equal(pythonNumber(source, 'STAY_PLANE_Y'), 0);
  assert.ok(Math.abs(pythonNumber(source, 'PYLON_TILT_DEGREES')) >= 10);
  assert.ok(Math.abs(pythonNumber(source, 'PYLON_TILT_DEGREES')) <= 15);
});

test('lab nối hai đầu Cầu Cánh Buồm với lane và verge đúng cao độ', () => {
  const items = labSets()['Sông và cầu'];
  assert.ok(items);
  assert.equal(items.filter(([name]) => name === 'ramp_a').length, 2);
  assert.deepEqual(
    items.find(([name]) => name === 'deck_a'),
    ['deck_a', [0, 0, 0], Math.PI / 2],
  );
  assert.deepEqual(
    items.find(([name]) => name === 'pylon_a'),
    ['pylon_a', [0, 0, 0], Math.PI / 2],
  );
  assert.equal(items.filter(([name]) => name.startsWith('lane_')).length, 4);
  assert.equal(items.filter(([name]) => name === 'verge_a').length, 4);
  assert.ok(items.some(([name]) => name === 'player'));
  for (const [, [, y, z]] of items.filter(([name]) => name.startsWith('lane_'))) {
    assert.equal(y, 0);
    assert.ok(Math.abs(z) === 26);
  }
  for (const [, [, y, z]] of items.filter(([name]) => name === 'verge_a')) {
    assert.equal(y, 0);
    assert.ok(Math.abs(z) === 26);
  }
});

test('bộ sông và mối nối đường trong lab không trùng mặt đồng phẳng', (context) => {
  const riverBuffer = readFileSync(join(ROOT, 'exported/river-parts.glb'));
  const roadBuffer = readFileSync(join(ROOT, 'exported/road-parts.glb'));
  if (isLfsPointer(riverBuffer) || isLfsPointer(roadBuffer)) {
    return context.skip('river-parts.glb hoặc road-parts.glb chưa tải nội dung LFS');
  }
  const riverGltf = readGlb(riverBuffer);
  const riverBin = readGlbBinary(riverBuffer);
  const roadGltf = readGlb(roadBuffer);
  const roadBin = readGlbBinary(roadBuffer);
  const parts = new Set(['deck_a', 'pylon_a', 'ramp_a', 'lane_a', 'lane_c', 'verge_a']);
  const riverSet = labSets()['Sông và cầu'];
  const placements = riverSet
    .filter(([name]) => parts.has(name))
    .map(([name, position, yaw], index) => {
      const river = partTriangles(riverGltf, riverBin, name);
      const triangles = river.length > 0 ? river : partTriangles(roadGltf, roadBin, name);
      assert.ok(triangles.length > 0, `missing ${name}`);
      return { label: `${name}#${index}`, triangles: placeTriangles(triangles, position, yaw) };
    });
  assert.deepEqual(coplanarOverlaps(placements, { acrossOnly: true }), []);
});

test('river-parts xuất ra đúng ngân sách, kích thước, vật liệu và lightmap', (context) => {
  const path = join(ROOT, 'exported/river-parts.glb');
  const buffer = readFileSync(path);
  if (isLfsPointer(buffer)) return context.skip('river-parts.glb chưa tải nội dung LFS');
  const config = loadConfig(ROOT);
  const kit = config.kits.find((entry) => entry.file === 'river-parts.glb');
  assert.deepEqual(
    checkModel(kit.file, readGlb(buffer), expectedKit(config, kit), readGlbBinary(buffer)),
    [],
  );
});
