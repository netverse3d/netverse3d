import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SIDEWALK_TOP, STREET_CELL } from '../runtime/street-look.mjs';
import { MIDRISE_EXAMPLES, TOWER_EXAMPLES, towerPlan } from '../runtime/tower-plan.mjs';
import {
  connectedComponents,
  coplanarOverlaps,
  partTriangles,
  placeTriangles,
  readAccessor,
} from './coplanar.mjs';
import { checkModel, isLfsPointer, loadConfig, readGlb, readGlbBinary } from './lib.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function partBounds(gltf, bin, name) {
  const triangles = partTriangles(gltf, bin, name);
  assert.ok(triangles.length > 0, `${name} has no triangles`);
  const bounds = [0, 1, 2].map(() => ({ min: Infinity, max: -Infinity }));
  for (const triangle of triangles) {
    for (const point of triangle) {
      for (const axis of [0, 1, 2]) {
        bounds[axis].min = Math.min(bounds[axis].min, point[axis]);
        bounds[axis].max = Math.max(bounds[axis].max, point[axis]);
      }
    }
  }
  return bounds;
}

function labSets(html) {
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

function triangleBounds(triangles) {
  return [0, 1, 2].map((axis) => ({
    min: Math.min(...triangles.flat().map((point) => point[axis])),
    max: Math.max(...triangles.flat().map((point) => point[axis])),
  }));
}

function planeSectionBounds(triangles, axis, coordinate) {
  const points = triangles
    .filter((triangle) => triangle.every((point) => Math.abs(point[axis] - coordinate) < 0.001))
    .flat();
  assert.ok(points.length > 0, `missing end face on axis ${axis} at ${coordinate}`);
  return [0, 1, 2].map((sectionAxis) => ({
    min: Math.min(...points.map((point) => point[sectionAxis])),
    max: Math.max(...points.map((point) => point[sectionAxis])),
  }));
}

test('cấu hình đăng ký bộ đường lớn với tám ô chuẩn, ngân sách và lưới 4 m', () => {
  const config = loadConfig(ROOT);
  const kit = config.kits.find((entry) => entry.file === 'road-parts.glb');
  assert.ok(kit, 'road-parts.glb is missing from assets.config.json');
  assert.equal(kit.source, 'parts-road.blend');
  assert.equal(kit.generator, 'pipeline/make_road_kit.py');
  assert.equal(kit.lightmap, true);

  assert.deepEqual(Object.keys(kit.slots).sort(), [
    'crossing',
    'island',
    'junction',
    'kerb_corner',
    'lane',
    'mark',
    'median',
    'verge',
  ]);
  assert.deepEqual(kit.slots.lane.variants, ['a', 'b', 'c']);
  assert.equal(kit.slots.lane.maxTriangles, 300);
  assert.deepEqual(kit.slots.lane.grid, { size: STREET_CELL, axes: [0, 2] });

  assert.deepEqual(kit.slots.median.variants, ['a', 'b']);
  assert.equal(kit.slots.median.maxTriangles, 500);
  assert.deepEqual(kit.slots.median.grid, { size: STREET_CELL, axes: [0] });
  assert.ok(kit.slots.median.anchors?.includes('collision_main'));

  assert.deepEqual(kit.slots.verge.variants, ['a']);
  assert.deepEqual(kit.slots.verge.grid, { size: STREET_CELL, axes: [0] });

  assert.ok(kit.slots.mark.variants.length >= 3);

  assert.deepEqual(kit.slots.junction.variants, ['a', 'b']);
  assert.equal(kit.slots.junction.maxTriangles, 300);
  assert.deepEqual(kit.slots.junction.grid, { size: STREET_CELL, axes: [0, 2] });

  assert.deepEqual(kit.slots.crossing.variants, ['a']);
  assert.equal(kit.slots.crossing.maxTriangles, 250);
  assert.deepEqual(kit.slots.crossing.grid, { size: STREET_CELL, axes: [0, 2] });

  assert.deepEqual(kit.slots.kerb_corner.variants, ['a', 'b']);
  assert.equal(kit.slots.kerb_corner.maxTriangles, 600);
  assert.deepEqual(kit.slots.kerb_corner.grid, { size: STREET_CELL, axes: [0, 2] });

  assert.deepEqual(kit.slots.island.variants, ['a']);
  assert.equal(kit.slots.island.maxTriangles, 500);
  assert.deepEqual(kit.slots.island.grid, { size: STREET_CELL, axes: [] });
  assert.ok(kit.slots.island.anchors?.includes('collision_main'));
});

test('thư viện xếp bộ đường lớn vào mục Phố và có tên tiếng Việt cho bộ và các ô', () => {
  const sections = JSON.parse(readFileSync(join(ROOT, 'library/shared/sections.json'), 'utf8'));
  const text = JSON.parse(readFileSync(join(ROOT, 'library/shared/text.json'), 'utf8'));
  const street = sections.find((section) => section.id === 'street');
  assert.ok(street?.kits?.includes('road-parts.glb'));
  assert.ok(text.parts.kits['road-parts.glb']);
  for (const slot of [
    'lane',
    'median',
    'verge',
    'mark',
    'junction',
    'crossing',
    'kerb_corner',
    'island',
  ]) {
    assert.ok(text.parts.slots[slot], `missing Vietnamese label for ${slot}`);
  }
});

test('phòng lab có ngã tư đại lộ hoàn chỉnh với đèn, vạch qua đường và nhân vật', () => {
  const sets = labSets(readFileSync(join(ROOT, 'library/lab.html'), 'utf8'));
  const items = sets['Ngã tư đại lộ'];
  assert.ok(items, 'missing Ngã tư đại lộ assembly');
  assert.ok(items.some(([name]) => name.startsWith('junction_')));
  assert.ok(items.some(([name]) => name.startsWith('median_')));
  assert.ok(items.some(([name]) => name.startsWith('lane_')));
  assert.ok(items.some(([name]) => name.startsWith('mark_')));
  assert.ok(items.filter(([name]) => name.startsWith('crossing_')).length >= 4);
  assert.equal(items.filter(([name]) => name.startsWith('kerb_corner_')).length, 4);
  assert.equal(items.filter(([name]) => name === 'verge_a').length, 16);
  assert.equal(items.filter(([name]) => name === 'signal_a').length, 4);
  assert.equal(items.filter(([name]) => name === 'walk_a').length, 4);
  assert.ok(items.some(([name]) => name.startsWith('streetlight_')));
  assert.ok(items.some(([name]) => name === 'player'));

  const verges = items.filter(([name]) => name === 'verge_a');
  const poles = items.filter(([name]) =>
    ['signal_a', 'walk_a', 'streetlight_a', 'streetlight_b'].includes(name),
  );
  for (const [name, [x, , z]] of poles) {
    const onVerge = verges.some(([, [vx, , vz], yaw]) => {
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const dx = x - vx;
      const dz = z - vz;
      const localX = dx * cos - dz * sin;
      const localZ = dx * sin + dz * cos;
      return Math.abs(localX) <= 1.8 && Math.abs(localZ) <= 0.8;
    });
    assert.ok(onVerge, `${name} tại ${x}, ${z} phải đứng gọn trên verge_a`);
  }
});

test('bốn góc vỉa hè trong ngã tư khớp đúng tiết diện với verge_a ở cả hai đầu', (context) => {
  const roadBuffer = readFileSync(join(ROOT, 'exported/road-parts.glb'));
  if (isLfsPointer(roadBuffer)) return context.skip('road-parts.glb chưa tải nội dung LFS');
  const gltf = readGlb(roadBuffer);
  const bin = readGlbBinary(roadBuffer);
  const items = labSets(readFileSync(join(ROOT, 'library/lab.html'), 'utf8'))['Ngã tư đại lộ'];
  const verges = items
    .filter(([name]) => name === 'verge_a')
    .map(([name, position, yaw]) => {
      const triangles = placeTriangles(partTriangles(gltf, bin, name), position, yaw);
      return { triangles, bounds: triangleBounds(triangles) };
    });

  for (const [name, position, yaw] of items.filter(([part]) => part.startsWith('kerb_corner_'))) {
    const triangles = placeTriangles(partTriangles(gltf, bin, name), position, yaw);
    const bounds = triangleBounds(triangles);
    const joins = [];
    for (const verge of verges) {
      for (const axis of [0, 2]) {
        const crossAxis = axis === 0 ? 2 : 0;
        const touching =
          Math.abs(bounds[axis].min - verge.bounds[axis].max) < 0.001
            ? bounds[axis].min
            : Math.abs(bounds[axis].max - verge.bounds[axis].min) < 0.001
              ? bounds[axis].max
              : null;
        const overlap =
          Math.min(bounds[crossAxis].max, verge.bounds[crossAxis].max) -
          Math.max(bounds[crossAxis].min, verge.bounds[crossAxis].min);
        if (touching === null || overlap < 1.9) continue;
        const cornerSection = planeSectionBounds(triangles, axis, touching);
        const vergeSection = planeSectionBounds(verge.triangles, axis, touching);
        for (const sectionAxis of [1, crossAxis]) {
          assert.ok(
            Math.abs(cornerSection[sectionAxis].min - vergeSection[sectionAxis].min) < 0.015,
            `${name} lệch đáy hoặc mép tiết diện tại ${touching}`,
          );
          assert.ok(
            Math.abs(cornerSection[sectionAxis].max - vergeSection[sectionAxis].max) < 0.015,
            `${name} lệch đỉnh hoặc bề rộng tiết diện tại ${touching}`,
          );
        }
        joins.push([axis, touching]);
      }
    }
    assert.equal(joins.length, 2, `${name} phải nối đúng hai verge_a`);
  }
});

test('phòng lab có đủ hai bộ ghép đường hai làn 8 m và đại lộ 16 m nối hẻm kèm nhân vật', () => {
  const sets = labSets(readFileSync(join(ROOT, 'library/lab.html'), 'utf8'));
  const entries = Object.values(sets).filter(
    (items) =>
      items.some(([name]) => name.startsWith('lane_')) &&
      items.some(([name]) => name.startsWith('mark_')),
  );
  assert.ok(entries.length >= 2, 'expected two road lab assemblies');

  const withMedian = entries.find((items) => items.some(([name]) => name.startsWith('median_')));
  const withoutMedian = entries.find(
    (items) => !items.some(([name]) => name.startsWith('median_')),
  );
  assert.ok(withoutMedian, 'expected an 8 m two-lane assembly');
  assert.ok(withMedian, 'expected a 16 m avenue assembly with median');

  for (const items of [withoutMedian, withMedian]) {
    assert.ok(items.some(([name]) => name.startsWith('verge_')));
    assert.ok(items.some(([name]) => name.startsWith('mark_')));
    assert.ok(items.some(([name]) => name.startsWith('road_')));
    assert.ok(items.some(([name]) => name.startsWith('sidewalk_')));
    assert.ok(items.some(([name]) => name === 'player'));

    const alleyRoads = items.filter(([name]) => name.startsWith('road_'));
    const alleyWalks = items.filter(([name]) => name.startsWith('sidewalk_'));
    const verges = items.filter(([name]) => name.startsWith('verge_'));
    const alleyZMin = Math.min(...alleyRoads.map(([, [, , z]]) => z - 2));
    const alleyZMax = Math.max(...alleyRoads.map(([, [, , z]]) => z + 2));
    const vergeBackZ = Math.min(...verges.map(([, [, , z]]) => z - 1));
    for (const [, [wx, , wz]] of alleyWalks) {
      assert.ok(wz - 2 >= alleyZMin, 'vỉa hè hẻm không được thò ra ngoài đường road_a');
      assert.ok(wz + 2 <= alleyZMax, 'vỉa hè hẻm phải nằm gọn dọc đường road_a');
      assert.equal(wz + 2, vergeBackZ, 'đầu vỉa hè hẻm phải khít mép sau của verge_a');
      assert.ok(Math.abs(wx) >= 2.5, 'vỉa hè hẻm không được lấn vào mặt đường road_a');
    }
  }

  const avenueLaneZs = new Set(
    withMedian.filter(([name]) => name.startsWith('lane_')).map(([, [, , z]]) => z),
  );
  assert.equal(avenueLaneZs.size, 4, '16 m avenue should span 4 lanes across');
});

test('bộ đường lớn xuất ra đạt kích thước, cao độ vỉa hè, độ nổi vạch kẻ và không trùng mặt đồng phẳng', (context) => {
  const roadPath = join(ROOT, 'exported/road-parts.glb');
  assert.ok(existsSync(roadPath), 'exported/road-parts.glb is missing');
  const roadBuffer = readFileSync(roadPath);
  if (isLfsPointer(roadBuffer)) return context.skip('road-parts.glb chưa tải nội dung LFS');

  const config = loadConfig(ROOT);
  const kit = config.kits.find((entry) => entry.file === 'road-parts.glb');
  assert.ok(kit);
  const gltf = readGlb(roadBuffer);
  const bin = readGlbBinary(roadBuffer);

  const expected = {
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
  assert.deepEqual(checkModel(kit.file, gltf, expected, bin), []);

  for (const variant of kit.slots.lane.variants) {
    const bounds = partBounds(gltf, bin, `lane_${variant}`);
    assert.ok(bounds[1].max >= 0 && bounds[1].max <= 0.005, `lane_${variant} road surface top`);
  }

  for (const variant of kit.slots.junction.variants) {
    const bounds = partBounds(gltf, bin, `junction_${variant}`);
    assert.ok(bounds[1].max >= 0 && bounds[1].max <= 0.005, `junction_${variant} road surface top`);
    const node = gltf.nodes.find((entry) => entry.name === `junction_${variant}`);
    const uvs = gltf.meshes[node.mesh].primitives.flatMap((primitive) =>
      readAccessor(gltf, bin, primitive.attributes.TEXCOORD_0),
    );
    const rows = new Set(uvs.map(([, v]) => Math.round(v * 1000)));
    assert.ok(rows.size >= 3, `junction_${variant} cần vệt bánh xe và miếng vá không định hướng`);
  }

  for (const variant of kit.slots.crossing.variants) {
    const bounds = partBounds(gltf, bin, `crossing_${variant}`);
    assert.ok(
      bounds[1].min >= 0.0019,
      `crossing_${variant} bottom ${bounds[1].min} must float >= 2 mm above road`,
    );
  }

  for (const variant of kit.slots.kerb_corner.variants) {
    const bounds = partBounds(gltf, bin, `kerb_corner_${variant}`);
    assert.ok(
      Math.abs(bounds[1].max - SIDEWALK_TOP) < 0.002,
      `kerb_corner_${variant} top ${bounds[1].max} != ${SIDEWALK_TOP}`,
    );
    assert.ok(Math.abs(bounds[1].min) < 0.002, `kerb_corner_${variant} base ${bounds[1].min} != 0`);
  }

  for (const variant of kit.slots.verge.variants) {
    const bounds = partBounds(gltf, bin, `verge_${variant}`);
    assert.ok(
      Math.abs(bounds[1].max - SIDEWALK_TOP) < 0.002,
      `verge_${variant} top ${bounds[1].max} != ${SIDEWALK_TOP}`,
    );
    assert.ok(Math.abs(bounds[1].min) < 0.002, `verge_${variant} base ${bounds[1].min} != 0`);
    assert.ok(
      Math.abs(bounds[2].max - bounds[2].min - 2.0) < 0.01,
      `verge_${variant} depth != 2 m`,
    );
    const topPerimeter = partTriangles(gltf, bin, `verge_${variant}`)
      .flat()
      .filter(([x, y, z]) => y > SIDEWALK_TOP - 0.015 && (Math.abs(x) > 1.98 || z < -0.98));
    assert.ok(topPerimeter.length > 0, `verge_${variant} thiếu mép trên tiếp giáp`);
    assert.ok(
      topPerimeter.some(([, y, z]) => z < -0.98 && Math.abs(y - SIDEWALK_TOP) < 0.003),
      `verge_${variant} mép sau tiếp giáp vỉa hè hẻm bị tụt bậc`,
    );
    assert.ok(
      topPerimeter.some(([x, y]) => Math.abs(x) > 1.98 && Math.abs(y - SIDEWALK_TOP) < 0.003),
      `verge_${variant} mép đầu hông bị tụt bậc`,
    );
  }

  for (const variant of kit.slots.lane.variants) {
    const node = gltf.nodes.find((entry) => entry.name === `lane_${variant}`);
    const uvs = gltf.meshes[node.mesh].primitives.flatMap((primitive) =>
      readAccessor(gltf, bin, primitive.attributes.TEXCOORD_0),
    );
    const rows = new Set(uvs.map(([, v]) => Math.round(v * 1000)));
    assert.ok(rows.size >= 3, `lane_${variant} cần biến thiên vật liệu mặt đường và vệt bánh xe`);
  }

  const markDComponents = new Set(connectedComponents(partTriangles(gltf, bin, 'mark_d')));
  assert.ok(
    markDComponents.size >= 3,
    'mark_d phải tách rõ hai bánh xe và thân xe tay ga để đọc được từ xa',
  );

  for (const variant of kit.slots.mark.variants) {
    const bounds = partBounds(gltf, bin, `mark_${variant}`);
    assert.ok(
      bounds[1].min >= 0.0019,
      `mark_${variant} bottom ${bounds[1].min} must float >= 2 mm above road`,
    );
  }

  const streetBuffer = readFileSync(join(ROOT, 'exported/street-parts.glb'));
  if (isLfsPointer(streetBuffer)) return context.skip('street-parts.glb chưa tải nội dung LFS');
  const streetGltf = readGlb(streetBuffer);
  const streetBin = readGlbBinary(streetBuffer);
  const trafficBuffer = readFileSync(join(ROOT, 'exported/traffic-parts.glb'));
  if (isLfsPointer(trafficBuffer)) return context.skip('traffic-parts.glb chưa tải nội dung LFS');
  const trafficGltf = readGlb(trafficBuffer);
  const trafficBin = readGlbBinary(trafficBuffer);

  const sets = labSets(readFileSync(join(ROOT, 'library/lab.html'), 'utf8'));
  const roadSets = Object.entries(sets).filter(
    ([, items]) =>
      items.some(([name]) => name.startsWith('lane_')) &&
      items.some(([name]) => name.startsWith('mark_')),
  );
  for (const [name, items] of roadSets) {
    const placements = items
      .filter(([part]) => part !== 'player')
      .map(([part, pos, yaw], index) => {
        const tris = partTriangles(gltf, bin, part);
        const streetTris = partTriangles(streetGltf, streetBin, part);
        const source =
          tris.length > 0
            ? tris
            : streetTris.length > 0
              ? streetTris
              : partTriangles(trafficGltf, trafficBin, part);
        assert.ok(source.length > 0, `${name}: missing ${part}`);
        return { label: `${part}#${index}`, triangles: placeTriangles(source, pos, yaw) };
      });
    assert.deepEqual(coplanarOverlaps(placements, { acrossOnly: true }), [], name);
  }
});
