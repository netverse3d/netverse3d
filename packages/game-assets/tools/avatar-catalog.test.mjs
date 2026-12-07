import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  AVATAR_SLOTS,
  avatarCatalogIssues,
  avatarGeometryIssues,
  avatarMeshLimits,
  avatarSelectionIssues,
  loadAvatarCatalog,
} from './avatar-catalog.mjs';
import { checkModel, isLfsPointer, loadConfig, readGlb, readGlbBinary } from './lib.mjs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const config = loadConfig(root);
const catalog = loadAvatarCatalog(root, config);
const bytes = readFileSync(new URL('../exported/avatar-wardrobe.glb', import.meta.url));
const player = readFileSync(new URL('../exported/player.glb', import.meta.url));
const content = !isLfsPointer(bytes) && !isLfsPointer(player);

test('năm ô có đúng năm mẫu riêng, không tính lựa chọn không dùng, và dùng ngân sách có sẵn', () => {
  assert.deepEqual(avatarCatalogIssues(catalog, config), []);
  assert.equal(catalog.items.length, 25);
  assert.equal(new Set(catalog.items.map((item) => item.id)).size, 25);
  for (const slot of AVATAR_SLOTS)
    assert.equal(catalog.items.filter((item) => item.slot === slot).length, 5);
  assert.equal(
    catalog.items.some((item) => ['cup', 'crate'].includes(item.id)),
    false,
  );
  const invalid = structuredClone(catalog);
  invalid.items[0].budgetSource = 'unapproved';
  assert.match(avatarCatalogIssues(invalid, config).join(), /budget source/);
});

test('mọi mẫu và mọi màu khai trong catalog tạo được lựa chọn hợp lệ', () => {
  for (const item of catalog.items)
    for (const color of item.colors) {
      const selection = structuredClone(catalog.defaultSelection);
      selection.items[item.slot] = { id: item.id, color };
      assert.deepEqual(avatarSelectionIssues(catalog, selection), [], item.id);
    }
});

test('mỗi mẫu có nguồn và ảnh xem trước thật, lớp cơ bản có ảnh riêng', () => {
  for (const item of catalog.items) {
    assert.ok(existsSync(join(root, item.preview)), item.preview);
    for (const source of item.sourceInputs)
      assert.ok(existsSync(join(root, 'source', source)), source);
  }
  assert.ok(existsSync(join(root, 'library/avatar-wardrobe/basic.png')));
});

test('không dùng từng ô và toàn bộ đồ vẫn giữ chỉ dẫn lớp cơ bản cho áo, quần và giày', () => {
  const selection = structuredClone(catalog.defaultSelection);
  for (const slot of AVATAR_SLOTS) {
    selection.items[slot] = { id: null, color: null };
    assert.deepEqual(avatarSelectionIssues(catalog, selection), []);
  }
  for (const slot of ['upper', 'lower', 'footwear'])
    assert.equal(catalog.slots[slot].base, catalog.base[slot]);
  assert.equal(catalog.slots.accessory.base, null);
  const beanie = catalog.items.find((item) => item.id === 'accessory_beanie');
  assert.deepEqual(beanie.coveredSlots, ['hair']);
  selection.items.hair = { id: 'hair_ponytail', color: 'ink' };
  selection.items.accessory = { id: beanie.id, color: 'violet' };
  assert.deepEqual(avatarSelectionIssues(catalog, selection), []);
});

test('từ chối hai phụ kiện, ô phụ, mẫu sai ô, màu lạ và version không hỗ trợ', () => {
  const mutations = [
    (selection) => {
      selection.items.accessory = [
        { id: 'accessory_glasses', color: 'ink' },
        { id: 'accessory_backpack', color: 'ink' },
      ];
    },
    (selection) => {
      selection.items.accessory2 = { id: 'accessory_backpack', color: 'ink' };
    },
    (selection) => {
      selection.items.upper.id = 'lower_jeans';
    },
    (selection) => {
      selection.items.hair.color = '#ffffff';
    },
    (selection) => {
      selection.items.upper.color = 'violet';
    },
    (selection) => {
      selection.version = 2;
    },
    (selection) => {
      selection.items.hair = null;
    },
  ];
  for (const mutate of mutations) {
    const selection = structuredClone(catalog.defaultSelection);
    mutate(selection);
    assert.ok(avatarSelectionIssues(catalog, selection).length);
  }
});

test(
  'GLB thật có đủ lớp cơ bản, 25 mẫu và trọng số trên đúng bộ xương chung',
  { skip: !content },
  () => {
    const gltf = readGlb(bytes);
    assert.deepEqual(avatarGeometryIssues(catalog, config, gltf), []);
    assert.deepEqual(
      checkModel(
        catalog.model,
        gltf,
        { bones: config.bones, clips: [], meshes: avatarMeshLimits(catalog, config) },
        readGlbBinary(bytes),
      ),
      [],
    );
    for (const item of catalog.items) {
      const node = gltf.nodes.find((entry) => entry.name === item.mesh);
      const materials = gltf.meshes[node.mesh].primitives.map(
        (part) => gltf.materials[part.material].name,
      );
      for (const name of item.colorMaterials)
        assert.ok(materials.includes(name), `${item.id}/${name}`);
    }
    for (const slot of ['upper', 'lower', 'footwear']) {
      const node = gltf.nodes.find((entry) => entry.name === catalog.base[slot]);
      const materials = gltf.meshes[node.mesh].primitives.map(
        (part) => gltf.materials[part.material].name,
      );
      assert.ok(materials.length);
      assert.equal(materials.includes('skin'), false);
    }
  },
);

test(
  'trần thân cũ áp cho cả tổ hợp áo/quần/giày, không chỉ kiểm riêng từng mesh',
  { skip: !content },
  () => {
    const gltf = readGlb(bytes);
    const node = gltf.nodes.find((entry) => entry.name === 'upper_hoodie');
    const primitive = gltf.meshes[node.mesh].primitives[0];
    gltf.accessors[primitive.indices].count += config.character.meshes.body.maxTriangles * 3;
    assert.match(avatarGeometryIssues(catalog, config, gltf).join(), /Avatar body combination/);
  },
);

test(
  'toàn bộ mẫu nhận được clip đứng, đi, ngồi từ player và mọi đỉnh skin hữu hạn',
  { skip: !content },
  async () => {
    const loader = new GLTFLoader();
    const parse = (buffer) =>
      loader.parseAsync(
        buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
        '',
      );
    const [wardrobe, original] = await Promise.all([parse(bytes), parse(player)]);
    const mixer = new THREE.AnimationMixer(wardrobe.scene);
    const referenceMixer = new THREE.AnimationMixer(original.scene);
    const point = new THREE.Vector3();
    let visited = 0;
    for (const name of ['idle', 'walk', 'sit_idle']) {
      mixer.stopAllAction();
      referenceMixer.stopAllAction();
      const clip = original.animations.find((entry) => entry.name === name);
      assert.ok(clip);
      mixer.clipAction(clip).play();
      referenceMixer.clipAction(clip).play();
      for (const fraction of [0, 0.25, 0.75]) {
        mixer.setTime(clip.duration * fraction);
        referenceMixer.setTime(clip.duration * fraction);
        wardrobe.scene.updateMatrixWorld(true);
        original.scene.updateMatrixWorld(true);
        for (const name of config.bones) {
          const actual = wardrobe.scene.getObjectByName(name).matrixWorld.elements;
          const expected = original.scene.getObjectByName(name).matrixWorld.elements;
          assert.ok(
            actual.every((value, index) => Math.abs(value - expected[index]) < 1e-5),
            `${clip.name}/${fraction}/${name}`,
          );
        }
        wardrobe.scene.traverse((mesh) => {
          if (!mesh.isSkinnedMesh) return;
          mesh.skeleton.update();
          for (let index = 0; index < mesh.geometry.attributes.position.count; index++) {
            mesh.getVertexPosition(index, point);
            assert.ok(point.toArray().every(Number.isFinite), `${name}/${mesh.name}/${index}`);
            visited++;
          }
        });
      }
    }
    assert.ok(visited > 0);
  },
);
