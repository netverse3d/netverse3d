import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkLightmapDensity,
  imagePixelSize,
  lightmapDensityTarget,
  partDensities,
  validateKitLightmap,
} from './lightmap-density.mjs';

const STANDARD = { street: 64, building: [16, 32], tolerance: 0.1, maxSize: 2048 };

function pngHeader(width, height) {
  const data = Buffer.alloc(24);
  Buffer.from('89504e470d0a1a0a', 'hex').copy(data, 0);
  data.writeUInt32BE(width, 16);
  data.writeUInt32BE(height, 20);
  return data;
}

function quadModel({ side = 1, uvSide, image = 256 }) {
  const positions = [0, 0, 0, side, 0, 0, side, 0, side, 0, 0, side];
  const coords = [0, 0, uvSide, 0, uvSide, uvSide, 0, uvSide];
  const indices = [0, 1, 2, 0, 2, 3];
  const png = pngHeader(image, image);
  const bin = Buffer.concat([
    Buffer.from(new Float32Array(positions).buffer),
    Buffer.from(new Float32Array(coords).buffer),
    Buffer.from(new Uint16Array(indices).buffer),
    png,
  ]);
  const gltf = {
    nodes: [{ name: 'tile_a', mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_1: 1 }, indices: 2 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3' },
      { bufferView: 1, componentType: 5126, count: 4, type: 'VEC2' },
      { bufferView: 2, componentType: 5123, count: 6, type: 'SCALAR' },
    ],
    bufferViews: [
      { byteOffset: 0, byteLength: 48 },
      { byteOffset: 48, byteLength: 32 },
      { byteOffset: 80, byteLength: 12 },
      { byteOffset: 92, byteLength: png.length },
    ],
    materials: [{ name: 'surface', occlusionTexture: { index: 0, texCoord: 1 } }],
    textures: [{ source: 0 }],
    images: [{ bufferView: 3, mimeType: 'image/png' }],
  };
  return { gltf, bin };
}

function failures(model, rule) {
  const messages = [];
  checkLightmapDensity(model.gltf, model.bin, rule, (message) => messages.push(message));
  return messages;
}

test('đo mật độ lightmap của món từ diện tích bề mặt và diện tích UV', () => {
  const { gltf, bin } = quadModel({ side: 2, uvSide: 0.5, image: 256 });
  const [part] = partDensities(gltf, bin, 256);
  assert.equal(part.name, 'tile_a');
  assert.ok(Math.abs(part.density - 64) < 1e-6);
});

test('đọc được cỡ ảnh PNG và JPEG', () => {
  assert.deepEqual(imagePixelSize(pngHeader(512, 256)), [512, 256]);
  const jpeg = Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0x00, 0x02,
    0x00, 0x03,
  ]);
  assert.deepEqual(imagePixelSize(jpeg), [512, 256]);
});

test('món đồ phố đúng 64 px/m trong dung sai thì qua', () => {
  const model = quadModel({ side: 1, uvSide: 0.25, image: 256 });
  assert.deepEqual(failures(model, { target: 64, tolerance: 0.1, maxSize: 2048 }), []);
});

test('món lệch quá 10% so với mật độ của cỡ bị báo kèm tên món', () => {
  const model = quadModel({ side: 1, uvSide: 0.3, image: 256 });
  const messages = failures(model, { target: 64, tolerance: 0.1, maxSize: 2048 });
  assert.equal(messages.length, 1);
  assert.match(messages[0], /^tile_a lightmap density 76\.8 px\/m, expected 64 px\/m ±10%$/);
});

test('ảnh lightmap vượt 2048 px bị báo kể cả với bộ small', () => {
  const model = quadModel({ side: 1, uvSide: 0.01, image: 4096 });
  const messages = failures(model, { target: null, tolerance: 0.1, maxSize: 2048 });
  assert.deepEqual(messages, ['lightmap is 4096 × 4096 px, larger than 2048 px']);
});

test('bộ small không bị ràng mật độ px/m', () => {
  const model = quadModel({ side: 1, uvSide: 0.9, image: 2048 });
  assert.deepEqual(failures(model, { target: null, tolerance: 0.1, maxSize: 2048 }), []);
});

test('bộ có lightmap phải khai cỡ và bộ công trình phải khai mục tiêu trong khoảng', () => {
  const kit = (fields) => ({ file: 'kit.glb', lightmap: true, ...fields });
  assert.deepEqual(validateKitLightmap(kit({ lightmapClass: 'street' }), STANDARD), []);
  assert.deepEqual(
    validateKitLightmap(kit({ lightmapClass: 'building', lightmapTarget: 24 }), STANDARD),
    [],
  );
  assert.deepEqual(validateKitLightmap(kit({}), STANDARD), [
    'kit.glb needs lightmapClass small, street, building, backdrop',
  ]);
  assert.deepEqual(
    validateKitLightmap(kit({ lightmapClass: 'building', lightmapTarget: 40 }), STANDARD),
    ['kit.glb needs lightmapTarget between 16 and 32 px/m'],
  );
  assert.deepEqual(
    validateKitLightmap(kit({ lightmapClass: 'street', lightmapTarget: 20 }), STANDARD),
    ['kit.glb declares lightmapTarget but only building kits have one'],
  );
  assert.deepEqual(validateKitLightmap({ file: 'kit.glb', lightmapClass: 'small' }, STANDARD), [
    'kit.glb declares lightmapClass without lightmap',
  ]);
});

test('mục tiêu mật độ lấy theo cỡ của bộ', () => {
  assert.equal(lightmapDensityTarget({ lightmapClass: 'street' }, STANDARD), 64);
  assert.equal(
    lightmapDensityTarget({ lightmapClass: 'building', lightmapTarget: 24 }, STANDARD),
    24,
  );
  assert.equal(lightmapDensityTarget({ lightmapClass: 'small' }, STANDARD), null);
  assert.equal(lightmapDensityTarget({ lightmapClass: 'backdrop' }, STANDARD), null);
});
