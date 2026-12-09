import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import * as THREE from 'three';
import { ALLEY_PROPS_EXHIBIT, VACANT_PLOT_EXHIBIT } from '../runtime/alley-look.mjs';
import { PARK_EXHIBIT } from '../runtime/park-look.mjs';
import { MIDRISE_EXAMPLES, TOWER_EXAMPLES, towerPlan } from '../runtime/tower-plan.mjs';

const ROOT = new URL('../', import.meta.url);
const HTML = readFileSync(new URL('library/lab.html', ROOT), 'utf8');
const CONFIG = JSON.parse(readFileSync(new URL('assets.config.json', ROOT), 'utf8'));
const RESTORED = {
  'Ba kiểu mặt tiền': ['tower_facade_a', 'tower_facade_b', 'tower_facade_c'],
  'Mặt tiền kính': ['tower_facade_a'],
  'Mặt tiền cửa sổ lõm': ['tower_facade_b'],
  'Mặt tiền lam dọc': ['tower_facade_c'],
  'Tháp Vành Mây': ['crescent_podium_a', 'crescent_shaft_a'],
  'Tháp Nhịp Trời': ['bundled_podium_a', 'bundled_shaft_a'],
};

function setsOf(html) {
  const match = html.match(/const SETS = (\{[\s\S]*?\n {6}\});/);
  assert.ok(match, 'Lab must declare its assembly catalog');
  return runInNewContext(`(${match[1]})`, {
    ALLEY_PROPS_EXHIBIT,
    VACANT_PLOT_EXHIBIT,
    PARK_EXHIBIT,
    MIDRISE_EXAMPLES,
    TOWER_EXAMPLES,
    towerPlan,
  });
}

function assertAssembly(html, name) {
  const placements = setsOf(html)[name];
  assert.ok(placements, `Lab is missing assembly: ${name}`);
  for (const part of [...RESTORED[name], 'player']) {
    assert.ok(
      placements.some(([actual]) => actual === part),
      `${name} is missing ${part}`,
    );
  }
}

for (const name of Object.keys(RESTORED)) {
  test(`lab mở bộ ghép ${name} với đúng thành phần và nhân vật`, () => {
    assertAssembly(HTML, name);
  });
}

test('lab gắn atlas mặt tiền cho vật liệu bộ thường và công thức nhà tầm trung', () => {
  assert.match(
    HTML,
    /import\s*\{\s*kitFacadeTexture\s*\}\s*from ['"]\.\.\/runtime\/facade-look\.mjs['"]/,
  );
  assert.match(HTML, /facade:\s*kitFacadeTexture\(gltf\.scene\)/);
  assert.match(HTML, /facade:\s*kitFacadeTexture\(kits\['tower-parts\.glb'\]\.scene\)/);
});

function reviewOf(html, search) {
  const match = html.match(/const reviewMode = [\s\S]*?: null;/);
  assert.ok(match, 'Lab must read its review mode and construct the review material');
  return runInNewContext(`${match[0]}; ({ reviewMode, reviewMaterial })`, {
    THREE,
    URLSearchParams,
    location: { search },
  });
}

test('URL graybox và silhouette chọn đúng vật liệu, URL thường giữ vật liệu gốc', () => {
  const gray = reviewOf(HTML, '?look=graybox');
  const silhouette = reviewOf(HTML, '?look=silhouette');
  try {
    assert.equal(gray.reviewMode, 'graybox');
    assert.equal(gray.reviewMaterial.isMeshStandardMaterial, true);
    assert.equal(silhouette.reviewMaterial.isMeshBasicMaterial, true);
    assert.equal(silhouette.reviewMaterial.color.getHex(), 0);
    assert.equal(silhouette.reviewMaterial.fog, false);
    assert.equal(reviewOf(HTML, '').reviewMaterial, null);
    assert.equal(reviewOf(HTML, '?look=unknown').reviewMaterial, null);
  } finally {
    gray.reviewMaterial.dispose();
    silhouette.reviewMaterial.dispose();
  }
});

test('hai khối đế không chồng nhau và nhân vật đứng ngoài footprint', () => {
  const placements = setsOf(HTML)['Hai tháp điểm nhấn'];
  const slots = CONFIG.kits.find(({ file }) => file === 'landmark-parts.glb').slots;
  const boxes = placements
    .filter(([name]) => name.includes('_podium_'))
    .map(([name, [x, , z]]) => {
      const [width, , depth] = slots[name.replace(/_a$/, '')].size;
      return { minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 };
    });
  assert.equal(boxes.length, 2);
  assert.ok(
    boxes[0].maxX <= boxes[1].minX || boxes[1].maxX <= boxes[0].minX,
    'Landmark podiums overlap',
  );
  const [, [x, , z]] = placements.find(([name]) => name === 'player');
  for (const box of boxes) {
    assert.ok(
      x < box.minX || x > box.maxX || z < box.minZ || z > box.maxZ,
      'Player is inside a podium footprint',
    );
  }
});

test('lab giữ bộ ghép sông cầu, làn xe, nhà ống và mã hiệu ứng thêm sau lỗi', () => {
  const sets = setsOf(HTML);
  for (const name of ['Sông và cầu', 'Làn xe và nhân vật', 'Ba toà nhà tầm trung']) {
    assert.ok(sets[name]?.length > 0, `Lab lost existing assembly: ${name}`);
  }
  assert.ok(Object.values(sets).some((items) => items.some(([name]) => name === 'shopfront_b')));
  assert.match(HTML, /createContactShadowMaterial\(THREE\)/);
  assert.match(HTML, /createWaterLook\(THREE, clone\)/);
});

test('bỏ bộ ghép hoặc làm mất tham số look khiến kiểm hồi quy báo lỗi', () => {
  for (const name of Object.keys(RESTORED)) {
    assert.throws(
      () => assertAssembly(HTML.replace(`'${name}':`, `'Missing assembly':`), name),
      /missing assembly/,
    );
  }
  assert.equal(
    reviewOf(HTML.replace("get('look')", "get('removed-look')"), '?look=graybox').reviewMaterial,
    null,
  );
});

test('nhân vật trong bộ ghép hai tháp đứng trên sân trước bậc thềm, không lọt vào khối đế', () => {
  const proportions = JSON.parse(
    readFileSync(new URL('pipeline/landmark-proportions.json', ROOT), 'utf8'),
  );
  const podiums = {
    crescent_podium_a: proportions.crescent.podium,
    bundled_podium_a: proportions.bundled.podium,
  };
  const checked = [];
  for (const [name, placements] of Object.entries(setsOf(HTML))) {
    const podium = placements.find(([part]) => part in podiums);
    const player = placements.find(([part]) => part === 'player');
    if (!podium || !player) continue;
    const [, depth] = podiums[podium[0]];
    const [, y, z] = player[1];
    assert.ok(z > depth / 2 + 2.4, `${name}: nhân vật nằm trong khối đế hoặc trên bậc`);
    assert.ok(z <= depth / 2 + 12, `${name}: nhân vật ra ngoài sân`);
    assert.equal(y, 0.36, `${name}: nhân vật phải đứng trên mặt sân`);
    checked.push(name);
  }
  assert.ok(checked.includes('Chân tháp Vành Mây') && checked.includes('Chân tháp Nhịp Trời'));
});
