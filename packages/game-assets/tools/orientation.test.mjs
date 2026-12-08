import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkModel } from './lib.mjs';
import { checkOrientation } from './orientation.mjs';

const CORNERS = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [1, 1, 1],
  [0, 1, 1],
];
const OUTWARD = [
  [0, 2, 1],
  [0, 3, 2],
  [4, 5, 6],
  [4, 6, 7],
  [0, 1, 5],
  [0, 5, 4],
  [2, 3, 7],
  [2, 7, 6],
  [1, 2, 6],
  [1, 6, 5],
  [3, 0, 4],
  [3, 4, 7],
];

function boxModel(parts) {
  const nodes = [];
  const meshes = [];
  const accessors = [];
  const bufferViews = [];
  const chunks = [];
  let offset = 0;
  const addView = (buffer) => {
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buffer.length });
    chunks.push(buffer);
    offset += buffer.length;
    return bufferViews.length - 1;
  };
  for (const { name, faces, origin = [0, 0, 0], size = 1 } of parts) {
    const positions = Buffer.alloc(CORNERS.length * 12);
    CORNERS.forEach((corner, i) =>
      corner.forEach((v, k) => positions.writeFloatLE(origin[k] + v * size, i * 12 + k * 4)),
    );
    const indices = Buffer.alloc(faces.length * 6 + ((faces.length * 6) % 4));
    faces.flat().forEach((index, i) => indices.writeUInt16LE(index, i * 2));
    accessors.push({ bufferView: addView(positions), componentType: 5126, count: 8, type: 'VEC3' });
    accessors.push({
      bufferView: addView(indices),
      componentType: 5123,
      count: faces.length * 3,
      type: 'SCALAR',
    });
    meshes.push({
      primitives: [
        {
          attributes: { POSITION: accessors.length - 2 },
          indices: accessors.length - 1,
          material: 0,
        },
      ],
    });
    nodes.push({ name, mesh: meshes.length - 1 });
  }
  return {
    gltf: { nodes, meshes, accessors, bufferViews, materials: [{ name: 'surface' }] },
    bin: Buffer.concat(chunks),
  };
}

const insideOut = OUTWARD.map(([a, b, c]) => [a, c, b]);
const oneFlipped = OUTWARD.map((face, i) => (i === 0 ? [face[0], face[2], face[1]] : face));

test('hộp quay mặt ra ngoài thì không có lỗi hướng mặt', () => {
  const { gltf, bin } = boxModel([{ name: 'crate_a', faces: OUTWARD }]);
  assert.deepEqual(checkOrientation(gltf, bin, ['crate_a']), []);
});

test('hộp lộn mặt bị báo là vỏ lộn mặt', () => {
  const { gltf, bin } = boxModel([{ name: 'crate_a', faces: insideOut }]);
  const [message, ...rest] = checkOrientation(gltf, bin, ['crate_a']);
  assert.match(message, /crate_a.*inside-out/);
  assert.deepEqual(rest, []);
});

test('một mặt quấn ngược bị báo là mặt lật', () => {
  const { gltf, bin } = boxModel([{ name: 'crate_a', faces: oneFlipped }]);
  assert.match(checkOrientation(gltf, bin, ['crate_a']).join('\n'), /crate_a.*3 edges.*flipped/);
});

test('khoang rỗng quay mặt vào trong một vỏ kín không bị coi là lộn mặt', () => {
  const { gltf, bin } = boxModel([{ name: 'tank_a', faces: OUTWARD, size: 2 }]);
  const cavity = boxModel([{ name: 'tank_a', faces: insideOut, origin: [0.5, 0.5, 0.5] }]);
  const shift = bin.length;
  gltf.bufferViews.push(
    ...cavity.gltf.bufferViews.map((view) => ({ ...view, byteOffset: view.byteOffset + shift })),
  );
  gltf.accessors.push(
    ...cavity.gltf.accessors.map((accessor) => ({
      ...accessor,
      bufferView: accessor.bufferView + 2,
    })),
  );
  gltf.meshes[0].primitives.push({ attributes: { POSITION: 2 }, indices: 3, material: 0 });
  assert.deepEqual(checkOrientation(gltf, Buffer.concat([bin, cavity.bin]), ['tank_a']), []);
});

test('cổng check của kit đỏ khi có một hộp lộn mặt', () => {
  const { gltf, bin } = boxModel([
    { name: 'crate_a', faces: OUTWARD },
    { name: 'crate_b', faces: insideOut, origin: [3, 0, 0] },
  ]);
  const expected = { kit: true, meshes: { crate_a: 12, crate_b: 12 }, palette: undefined };
  const errors = checkModel('kit.glb', gltf, expected, bin).join('\n');
  assert.match(errors, /crate_b.*inside-out/);
  assert.doesNotMatch(errors, /crate_a.*inside-out/);
});
