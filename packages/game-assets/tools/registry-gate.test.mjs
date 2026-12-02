import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dataIssues, sourceIssues, sceneSourceFiles, sceneAllowlist } from './registry-gate.mjs';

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

test('phát hiện chuỗi đường dẫn mô hình cùng tệp và dòng', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'scene.ts');
  writeFileSync(file, "loader.loadAsync('/game-assets/exported/foo.glb')");
  const errors = sourceIssues([file], []);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 1);
  assert.equal(errors[0].file.replaceAll('\\', '/'), file.replaceAll('\\', '/'));
  assert.equal(errors[0].rule, 'model');
});

test('phát hiện đường dẫn mô hình dùng template literal', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'scene.ts');
  writeFileSync(file, 'loader.loadAsync(`' + '${base}' + '/exported/foo.glb`)');
  assert.equal(sourceIssues([file], [])[0].rule, 'model');
});

test('phát hiện cảnh tự dựng hình học', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'scene.ts');
  writeFileSync(file, 'new THREE.BoxGeometry(1, 1, 1)');
  assert.equal(sourceIssues([file], [])[0].rule, 'geometry');
});

test('từ chối ngoại lệ không có lý do', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'scene.ts');
  writeFileSync(file, 'new THREE.BoxGeometry(1, 1, 1)');
  assert.throws(
    () => sourceIssues([file], [{ file, rule: 'geometry', match: /BoxGeometry/ }]),
    /reason/,
  );
});

test('cảnh thật chỉ dùng mô hình đăng ký và không tự dựng hình', () => {
  const repo = resolve(root, '../..');
  const issues = sourceIssues(sceneSourceFiles(repo), sceneAllowlist(repo));
  assert.deepEqual(issues, [], JSON.stringify(issues, null, 2));
});

test('ngoại lệ chỉ miễn đúng biểu thức, không che hình học lân cận', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'scene.ts');
  writeFileSync(
    file,
    'new THREE.BoxGeometry(1); new THREE.BoxGeometry(2)\nnew THREE.BoxGeometry(1)\nnew THREE.BoxGeometry(2)',
  );
  const allowlist = [
    { file, rule: 'geometry', match: /^new THREE\.BoxGeometry\(2\)/, reason: 'debug' },
  ];
  assert.equal(sourceIssues([file], allowlist).length, 2);
});

test('phạm vi chỉ gồm TypeScript của web và MJS runtime không đệ quy', (t) => {
  const dir = fixture(t);
  const web = join(dir, 'apps/web-3d/src');
  const runtime = join(dir, 'packages/game-assets/runtime');
  const library = join(dir, 'packages/game-assets/library');
  for (const path of [web, runtime, library]) mkdirSync(path, { recursive: true });
  for (const file of [
    join(web, 'keep.ts'),
    join(web, 'skip.mjs'),
    join(runtime, 'keep.mjs'),
    join(runtime, 'skip.ts'),
    join(library, 'street.html'),
  ])
    writeFileSync(file, '');
  assert.deepEqual(
    sceneSourceFiles(dir)
      .map((item) => basename(item))
      .sort(),
    ['keep.mjs', 'keep.ts', 'street.html'],
  );
});

test('phát hiện template mô hình trải qua nhiều dòng', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'scene.ts');
  writeFileSync(file, 'loader.loadAsync(`foo\nbar.glb`)');
  assert.equal(sourceIssues([file], []).length, 1);
});

test('ngoại lệ chỉ áp dụng trong hàm đã khai', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'scene.ts');
  writeFileSync(
    file,
    'function createRainSystem() { new THREE.BufferGeometry() }\nfunction buildWorld() { new THREE.BufferGeometry() }',
  );
  const allowlist = [
    {
      file,
      rule: 'geometry',
      match: /^createRainSystem:new THREE\.BufferGeometry\(\)/,
      reason: 'rain',
    },
  ];
  const issues = sourceIssues([file], allowlist);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].line, 2);
});

test('biến thể sai trong khối chỉ báo tại tệp khối với tên món', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'blocks/hem-mau.json');
  change(file, (block) => {
    block.variants.sidewalk = 'unknown';
  });
  const issues = dataIssues({ root: dir, config });
  assert.equal(issues.length, 1);
  assert.equal(issues[0].file, file);
  assert.match(issues[0].name, /street-parts\/sidewalk_unknown/);
});

test('công thức sai id vẫn báo đúng tệp biến thể sai', (t) => {
  const dir = fixture(t);
  const file = join(dir, 'recipes/tim-neon.json');
  change(file, (recipe) => {
    recipe.id = 'another';
    recipe.variants.desk = 'x';
  });
  assert.ok(
    dataIssues({ root: dir, config }).some(
      (item) => item.file === file && item.message.includes('variant x'),
    ),
  );
});

test('cổng quét tệp cảnh nhưng bỏ qua các tệp test cùng thư mục', (t) => {
  const dir = fixture(t);
  const web = join(dir, 'apps/web-3d/src');
  const runtime = join(dir, 'packages/game-assets/runtime');
  const library = join(dir, 'packages/game-assets/library');
  for (const path of [web, runtime, library]) mkdirSync(path, { recursive: true });
  for (const name of [
    'scene.ts',
    'scene.test.ts',
    'scene.test.tsx',
    'scene.spec.ts',
    'scene.spec.tsx',
  ])
    writeFileSync(join(web, name), 'new THREE.BoxGeometry(1)');
  writeFileSync(join(library, 'street.html'), '');
  const files = sceneSourceFiles(dir);
  assert.deepEqual(
    sourceIssues(files, []).map((issue) => basename(issue.file)),
    ['scene.ts'],
  );
});
