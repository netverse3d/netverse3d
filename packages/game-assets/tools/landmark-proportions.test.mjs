import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { partTriangles } from './coplanar.mjs';
import { checkDataTextures, isLfsPointer, readGlb, readGlbBinary } from './lib.mjs';
import { auditLandmarks, compareMeasurement } from './landmark-audit.mjs';

const root = new URL('../', import.meta.url);
const dimensions = JSON.parse(readFileSync(new URL('pipeline/landmark-proportions.json', root)));
const content = readFileSync(new URL('exported/landmark-parts.glb', root));
const references = JSON.parse(readFileSync(new URL('landmark-references.json', import.meta.url)));
const landmarkSlots = JSON.parse(readFileSync(new URL('assets.config.json', root))).kits.find(
  (kit) => kit.file === 'landmark-parts.glb',
).slots;

test('số đo có nguồn độc lập của GLB thật nằm trong sai số 5%, phần không áp dụng được báo riêng', (t) => {
  if (isLfsPointer(content)) return t.skip('Workflow assets tải nội dung Git LFS thật.');
  const report = auditLandmarks(content, dimensions, references);
  assert.equal(
    report.failed,
    0,
    JSON.stringify(report.measurements.filter((row) => row.status === 'fail')),
  );
  assert.equal(report.passed, 24);
  assert.equal(report.unverified, 0);
  assert.equal(report.notApplicable, 20);
  assert.equal(report.complete, true);
});

function close(actual, expected, label, tolerance = 0.03) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} / ${expected}`);
}

test('hai LOD dùng chung atlas mặt tiền PNG nhúng và giữ đủ lớp kính', (t) => {
  if (isLfsPointer(content)) return t.skip('Workflow assets tải nội dung Git LFS thật.');
  const gltf = readGlb(content);
  assert.deepEqual(
    checkDataTextures(gltf, readGlbBinary(content), ['facade-index-atlas-landmark']),
    [],
  );
  const decal = gltf.materials.findIndex((material) => material.name === 'decal');
  assert.ok(gltf.materials[decal].pbrMetallicRoughness.baseColorTexture);
  for (const name of ['bundled', 'crescent']) {
    for (const suffix of ['', '_low']) {
      const node = gltf.nodes.find((node) => node.name === `${name}_shaft_a${suffix}`);
      const primitive = gltf.meshes[node.mesh].primitives.find(
        (primitive) => primitive.material === decal,
      );
      assert.ok(primitive?.attributes.TEXCOORD_0 !== undefined, `${name}${suffix}`);
    }
  }
});

test('hai tháp giữ cao độ kiến trúc và đường bao ở cả hai mức chi tiết', (t) => {
  if (isLfsPointer(content)) return t.skip('Tải nội dung Git LFS để kiểm hình học.');
  const gltf = readGlb(content);
  const binary = readGlbBinary(content);
  for (const [name, spec] of [
    ['bundled', dimensions.bundled],
    ['crescent', dimensions.crescent],
  ]) {
    const variants = ['', '_low'].map((suffix) =>
      partTriangles(gltf, binary, `${name}_shaft_a${suffix}`),
    );
    for (const [index, triangles] of variants.entries()) {
      const points = triangles.flat();
      const ys = points.map((point) => point[1]);
      close(Math.min(...ys), 0, `${name}: chân thân ${index}`);
      close(Math.max(...ys) + dimensions.shaftBase, spec.height, `${name}: đỉnh ${index}`);
      const node = gltf.nodes.find((node) => node.name === `${name}_shaft_a${index ? '_low' : ''}`);
      const primitives = gltf.meshes[node.mesh].primitives;
      const materials = primitives.map((primitive) => gltf.materials[primitive.material].name);
      assert.ok(materials.includes('decal') && materials.includes('glow'), name);
      assert.ok(primitives.length <= 3, `${name}: lời gọi vẽ`);
      assert.ok(triangles.length <= landmarkSlots[`${name}_shaft`].maxTriangles, name);
    }
    assert.ok(variants[1].length < variants[0].length, name);
    assert.ok(variants[1].length <= landmarkSlots[`${name}_shaft`].lod.maxTriangles, name);
    const extrema = (triangles, axis) => [
      Math.min(...triangles.flat().map((point) => point[axis])),
      Math.max(...triangles.flat().map((point) => point[axis])),
    ];
    for (const axis of [0, 2]) {
      extrema(variants[0], axis).forEach((value, index) =>
        close(extrema(variants[1], axis)[index], value, `${name}: biên ${axis}/${index}`),
      );
    }
  }
});

test('sàn trực thăng có đường kính và phần nhô đúng số đo công khai, ở cả hai LOD', (t) => {
  if (isLfsPointer(content)) return t.skip('Tải nội dung Git LFS để kiểm hình học.');
  const gltf = readGlb(content);
  const binary = readGlbBinary(content);
  const spec = dimensions.crescent;
  const top = spec.helipadHeight - dimensions.shaftBase;
  const profile = spec.profile.find(([z]) => z === spec.helipadHeight);
  for (const suffix of ['', '_low']) {
    const faces = partTriangles(gltf, binary, `crescent_shaft_a${suffix}`).filter((triangle) =>
      triangle.every((point) => Math.abs(point[1] - top) < 0.001),
    );
    assert.ok(faces.length > 0, suffix);
    const points = faces.flat();
    const xs = points.map((point) => point[0]);
    const zs = points.map((point) => point[2]);
    close(Math.max(...xs) - Math.min(...xs), spec.helipadDiameter, `đường kính X ${suffix}`);
    close(Math.max(...zs) - Math.min(...zs), spec.helipadDiameter, `đường kính Z ${suffix}`);
    close(
      Math.max(...xs) - (profile[1] + profile[3]),
      spec.helipadProjection,
      `phần nhô ${suffix}`,
    );
  }
});

test('mép sàn trực thăng tròn đủ 96 đỉnh ở bản gần và 32 đỉnh ở bản xa', (t) => {
  if (isLfsPointer(content)) return t.skip('Tải nội dung Git LFS để kiểm hình học.');
  const gltf = readGlb(content);
  const binary = readGlbBinary(content);
  const spec = dimensions.crescent;
  const top = spec.helipadHeight - dimensions.shaftBase;
  const radius = spec.helipadDiameter / 2;
  const profile = spec.profile.find(([z]) => z === spec.helipadHeight);
  for (const [suffix, expected] of [
    ['', 96],
    ['_low', 32],
  ]) {
    const points = partTriangles(gltf, binary, `crescent_shaft_a${suffix}`)
      .flat()
      .filter((point) => Math.abs(point[1] - top) < 0.001);
    const centre = profile[1] + profile[3] + spec.helipadProjection - radius;
    const rim = new Set(
      points
        .filter((point) => Math.abs(Math.hypot(point[0] - centre, point[2]) - radius) < 0.01)
        .map((point) => `${point[0].toFixed(3)},${point[2].toFixed(3)}`),
    );
    assert.equal(rim.size, expected, `crescent_shaft_a${suffix}`);
  }
});

const reference = { id: 'example', expected: 100, evidence: 'published-number' };

test('sai số tương đối dùng mẫu số của nguồn, nhận đúng biên 5% và chặn vượt biên', () => {
  assert.deepEqual(compareMeasurement(105, reference, 5), { status: 'pass', errorPercent: 5 });
  assert.equal(compareMeasurement(95, reference, 5).status, 'pass');
  assert.equal(compareMeasurement(105.001, reference, 5).status, 'fail');
  assert.equal(compareMeasurement(94.999, reference, 5).status, 'fail');
});

test('số trùng với nguồn nhưng khác đại lượng vật lý vẫn chưa được xác minh', () => {
  const row = {
    ...references.measurements.find((row) => row.metric === 'helipadEnvelopeDepth'),
    evidence: 'not-comparable',
  };
  assert.deepEqual(compareMeasurement(2.1, row, 5), { status: 'unverified', errorPercent: null });
  assert.throws(
    () => compareMeasurement(2.1, { ...row, reason: '' }, 5),
    /Missing evidence limitation/,
  );
});

test('đại lượng không áp dụng phải có lý do và liên kết quyết định của chủ dự án', () => {
  const row = references.measurements.find((row) => row.evidence === 'not-applicable');
  assert.deepEqual(compareMeasurement(1, row, 5), { status: 'not-applicable', errorPercent: null });
  assert.throws(
    () => compareMeasurement(1, { ...row, reason: ' ' }, 5),
    /Missing not-applicable reason/,
  );
  assert.throws(
    () => compareMeasurement(1, { ...row, decidedIn: undefined }, 5),
    /Missing not-applicable decision/,
  );
});

test('kiểm từng nhịp, không để giá trị trung vị che một nhịp sai', () => {
  const grid = { ...reference, expected: 9 };
  assert.equal(compareMeasurement([9, 9, 9, 9], grid, 5).status, 'pass');
  assert.equal(compareMeasurement([9, 9, 8, 10], grid, 5).status, 'fail');
  assert.throws(() => compareMeasurement([], grid, 5), /Invalid measurement/);
});

test('từ chối nguồn rỗng, số không hữu hạn, loại bằng chứng lạ và việc nới ngưỡng', () => {
  for (const actual of [0, NaN, Infinity])
    assert.throws(() => compareMeasurement(actual, reference, 5), /Invalid measurement/);
  assert.throws(
    () => compareMeasurement(100, { ...reference, expected: null }, 5),
    /Invalid measurement/,
  );
  assert.throws(
    () => compareMeasurement(100, { ...reference, evidence: 'estimated' }, 5),
    /Unknown evidence type/,
  );
  assert.throws(() => compareMeasurement(100, reference, 6), /5 percent limit/);
});

test('đo tọa độ GLB thực, phát hiện mô hình bị kéo cao dù metadata accessor và script giữ nguyên', (t) => {
  if (isLfsPointer(content)) return t.skip('Workflow assets kiểm số đo trên nội dung LFS thật.');
  const mutated = Buffer.from(content);
  const gltf = readGlb(mutated);
  const binary = readGlbBinary(mutated);
  const positions = new Set(
    gltf.meshes.flatMap((mesh) =>
      mesh.primitives.map((primitive) => primitive.attributes.POSITION),
    ),
  );
  for (const index of positions) {
    const accessor = gltf.accessors[index];
    const view = gltf.bufferViews[accessor.bufferView];
    const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    for (let point = 0; point < accessor.count; point += 1) {
      const offset = start + point * (view.byteStride ?? 12) + 4;
      binary.writeFloatLE(binary.readFloatLE(offset) * 1.1, offset);
    }
  }
  const report = auditLandmarks(mutated, dimensions, references);
  for (const row of report.measurements.filter((row) =>
    ['architecturalHeight', 'helipadHeight'].includes(row.metric),
  )) {
    assert.equal(row.status, 'fail', row.id);
  }
  for (const row of report.measurements.filter((row) => row.metric === 'occupiedHeight')) {
    assert.ok(row.actual > row.expected * 1.09);
    assert.equal(row.status, 'not-applicable');
  }
  assert.equal(report.complete, false);
});

test('không lấy chiều cao khai trong script làm bằng chứng kích thước GLB', (t) => {
  if (isLfsPointer(content)) return t.skip('Cần nội dung GLB thật.');
  const changed = structuredClone(dimensions);
  changed.bundled.height = 999;
  changed.crescent.height = 999;
  const report = auditLandmarks(content, changed, references);
  for (const row of report.measurements.filter((row) => row.metric === 'architecturalHeight'))
    assert.equal(row.status, 'pass');
});

test('lệnh nghiệm thu đầy đủ thoát 0 khi mọi đại lượng có nguồn hoặc được chốt không áp dụng', (t) => {
  if (isLfsPointer(content)) return t.skip('Cần nội dung GLB thật.');
  const script = new URL('measure-landmarks.mjs', import.meta.url);
  const result = spawnSync(process.execPath, [fileURLToPath(script), '--require-complete'], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.failed, 0);
  assert.equal(report.unverified, 0);
  assert.equal(report.complete, true);
});

test('chỉ cần một đại lượng chưa chốt thì báo cáo không đầy đủ', (t) => {
  if (isLfsPointer(content)) return t.skip('Cần nội dung GLB thật.');
  const measurements = references.measurements.map((row) =>
    row.id === 'crescent.roofSlope'
      ? { ...row, evidence: 'unverified', decidedIn: undefined }
      : row,
  );
  const report = auditLandmarks(content, dimensions, { ...references, measurements });
  assert.equal(report.unverified, 2);
  assert.equal(report.complete, false);
});

test('không thể xoá mục chưa có nguồn hoặc lặp mục đạt để tạo báo cáo đầy đủ giả', (t) => {
  if (isLfsPointer(content)) return t.skip('Workflow assets tải nội dung GLB thật.');
  assert.throws(
    () => auditLandmarks(content, dimensions, { ...references, measurements: [] }),
    /Incomplete reference coverage/,
  );
  const onlyComparable = references.measurements.filter(
    (row) => row.evidence === 'published-number' || row.evidence === 'dimensioned-design',
  );
  assert.throws(
    () => auditLandmarks(content, dimensions, { ...references, measurements: onlyComparable }),
    /Incomplete reference coverage/,
  );
  assert.throws(
    () =>
      auditLandmarks(content, dimensions, {
        ...references,
        measurements: [...references.measurements, references.measurements[0]],
      }),
    /Incomplete reference coverage/,
  );
});
