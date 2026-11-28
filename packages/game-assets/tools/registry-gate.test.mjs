import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dataIssues } from './registry-gate.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(root, 'assets.config.json'), 'utf8'));
function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'registry-gate-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  for (const dir of ['blocks', 'city-maps', 'recipes'])
    cpSync(join(root, dir), join(temp, dir), { recursive: true });
  return temp;
}
function change(path, mutate) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  mutate(data);
  writeFileSync(path, JSON.stringify(data));
}

test('bản đồ báo bộ và biến thể chưa đăng ký cùng tên tệp', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'city-maps/khu-mau.json');
  change(file, (map) =>
    map.districts[0].lots[0].components.push({ kit: 'street-parts', slot: 'road', variant: 'x' }),
  );
  const errors = dataIssues({ root: dir, config });
  assert.equal(errors.length, 1);
  assert.equal(errors[0].file, file);
  assert.equal(errors[0].name, 'street-parts/road_x');
});

test('món đang chờ đã đăng ký phải báo pending-resolved', (t) => {
  const dir = fixture(t);
  change(join(dir, 'city-maps/khu-mau.json'), (map) =>
    map.pending.push({ kit: 'street-parts', slot: 'road', variant: 'a', issue: 42 }),
  );
  assert.ok(dataIssues({ root: dir, config }).some((item) => item.code === 'pending-resolved'));
});

test('khối phố báo biến thể lạ cùng tên tệp và món', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'blocks/hem-mau.json');
  change(file, (block) => {
    block.variants.sidewalk = 'unknown';
  });
  assert.ok(
    dataIssues({ root: dir, config }).some(
      (item) => item.file === file && item.name.includes('sidewalk_unknown'),
    ),
  );
});

test('công thức báo biến thể lạ cùng tên tệp', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'recipes/tim-neon.json');
  change(file, (recipe) => {
    recipe.variants.desk = 'x';
  });
  assert.ok(
    dataIssues({ root: dir, config }).some(
      (item) => item.file === file && item.message.includes('variant x'),
    ),
  );
});

test('dữ liệu cảnh thật đều dùng thành phần đã đăng ký', () => {
  assert.deepEqual(dataIssues({ root, config }), []);
});
