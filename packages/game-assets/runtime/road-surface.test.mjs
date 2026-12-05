import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { applyWeatherToOutdoor } from './lighting.mjs';
import {
  ROAD_SURFACE,
  calculateRoadRoughness,
  createWetRoadMaterial,
  puddleAt,
  roadRoughnessAt,
  useWetRoads,
} from './road-surface.mjs';
import { isRoadSurfacePart } from './street-look.mjs';

const config = JSON.parse(readFileSync(new URL('../assets.config.json', import.meta.url)));

function compile(material) {
  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <project_vertex>\n',
    fragmentShader: '#include <common>\n#include <roughnessmap_fragment>\n',
  };
  material.onBeforeCompile(shader, null);
  return shader;
}

test('thông số mặt đường ướt trong mã khớp cấu hình vật liệu dùng chung', () => {
  assert.deepEqual(ROAD_SURFACE, config.roadSurface);
});

test('độ nhám khi mưa lấy mức ướt từ cấu hình dùng chung', () => {
  const soaked = { ...ROAD_SURFACE, wetRoughness: 0.3 };
  assert.equal(calculateRoadRoughness(0.85, 1, soaked), 0.3);
  assert.equal(calculateRoadRoughness(0.85, 0), 0.85);
  assert.equal(calculateRoadRoughness(0.85, 1), config.roadSurface.wetRoughness);
});

test('vũng nước loang không đều: có chỗ ướt bóng xen chỗ khô', () => {
  const samples = [];
  for (let x = 0; x < 40; x += 0.5) for (let z = 0; z < 40; z += 0.5) samples.push(puddleAt(x, z));
  const puddles = samples.filter((value) => value > 0.9).length / samples.length;
  const dry = samples.filter((value) => value < 0.1).length / samples.length;
  assert.ok(puddles > 0.1 && puddles < 0.6, `vũng chiếm ${puddles}`);
  assert.ok(dry > 0.1 && dry < 0.7, `chỗ khô chiếm ${dry}`);
  const rough = samples.map((_, index) => roadRoughnessAt(index * 0.37, index * 0.61, 1));
  assert.ok(Math.min(...rough) < 0.25 && Math.max(...rough) > 0.6);
});

test('đường khô giữ độ nhám khô ở mọi chỗ', () => {
  for (let x = 0; x < 10; x += 1.3)
    assert.equal(roadRoughnessAt(x, x * 2, 0), ROAD_SURFACE.dryRoughness);
});

test('vật liệu đường đọc ngưỡng vũng, mức ướt và mặt nằm từ cấu hình dùng chung', () => {
  const surface = new THREE.MeshStandardMaterial({ name: 'surface' });
  const custom = {
    ...ROAD_SURFACE,
    wetRoughness: 0.2,
    puddle: { ...ROAD_SURFACE.puddle, edge: [0.33, 0.71] },
  };
  const road = createWetRoadMaterial(surface, { wetness: 0.4, surface: custom });
  const shader = compile(road);
  assert.equal(road.roughness, ROAD_SURFACE.dryRoughness);
  assert.equal(shader.uniforms.roadWetness.value, 0.4);
  assert.match(shader.fragmentShader, /smoothstep\(0\.33, 0\.71,/);
  assert.match(shader.fragmentShader, /roughnessFactor = mix\(roughnessFactor, 0\.2, roadWet\)/);
  assert.match(shader.fragmentShader, /smoothstep\(0\.72, 0\.98, vRoadUp\)/);
  assert.notEqual(road.customProgramCacheKey(), surface.customProgramCacheKey());
});

test('vật liệu đường giữ bản vá shader của vật liệu gốc', () => {
  const surface = new THREE.MeshStandardMaterial({ name: 'surface' });
  surface.onBeforeCompile = (shader) => {
    shader.fragmentShader += '\n// lightmap patch';
  };
  const shader = compile(createWetRoadMaterial(surface));
  assert.match(shader.fragmentShader, /\/\/ lightmap patch/);
});

test('chỉ ô mặt đường được thay vật liệu ướt, nhà và vỉa hè giữ vật liệu chung', () => {
  const surface = new THREE.MeshStandardMaterial({ name: 'surface' });
  const group = new THREE.Group();
  const mesh = (part) => {
    const item = new THREE.Mesh(new THREE.BufferGeometry(), surface);
    item.userData.part = part;
    group.add(item);
    return item;
  };
  const lane = mesh('lane_a');
  const road = mesh('road_c');
  const sidewalk = mesh('sidewalk_a');
  const storey = mesh('storey_b');
  const wet = useWetRoads(group, surface, isRoadSurfacePart);
  assert.equal(lane.material, wet);
  assert.equal(road.material, wet);
  assert.equal(sidewalk.material, surface);
  assert.equal(storey.material, surface);
});

test('thời tiết đổi độ ướt của vật liệu đường', () => {
  const road = createWetRoadMaterial(new THREE.MeshStandardMaterial({ name: 'surface' }));
  applyWeatherToOutdoor({ update() {} }, { wetness: 0.65 }, { roads: [road] });
  assert.equal(road.userData.roadWetness.value, 0.65);
});
