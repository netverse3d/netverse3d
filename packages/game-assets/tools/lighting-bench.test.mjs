import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { lightingChoices, benchState, benchSearch } from '../library/shared/lighting-data.mjs';
import { LIGHTING_PRESETS } from '../runtime/lighting.mjs';
import { applyBenchLighting } from '../runtime/lighting-bench.mjs';

const config = JSON.parse(readFileSync(new URL('../assets.config.json', import.meta.url)));

test('phòng thử liệt kê mọi ô và biến thể cùng nhân vật, đạo cụ, cảnh đã đăng ký', () => {
  const choices = lightingChoices(config);
  assert.equal(new Set(choices.map(({ id }) => id)).size, choices.length);
  for (const kit of config.kits) {
    for (const [slot, spec] of Object.entries(kit.slots)) {
      for (const variant of spec.variants) {
        assert.ok(
          choices.some(({ file, part }) => file === kit.file && part === `${slot}_${variant}`),
        );
        if (spec.lod)
          assert.ok(
            choices.some(
              ({ file, part }) =>
                file === kit.file && part === `${slot}_${variant}_${spec.lod.suffix}`,
            ),
          );
      }
    }
  }
  assert.ok(choices.some(({ file, part }) => file === config.character.file && part === null));
  assert.ok(choices.some(({ file }) => file === config.character.lodFile));
  for (const prop of config.props) assert.ok(choices.some(({ file }) => file === prop.file));
  for (const scene of config.scenes) assert.ok(choices.some(({ file }) => file === scene.file));
});

test('mọi preset và trạng thái được giữ qua URL, tham số lạ rơi về giá trị hợp lệ', () => {
  const choices = lightingChoices(config);
  for (const preset of Object.keys(LIGHTING_PRESETS)) {
    const state = {
      asset: choices.at(-1).id,
      preset,
      shadows: true,
      bloom: false,
      fog: false,
      criteria: true,
      view: 'side',
    };
    assert.deepEqual(benchState(benchSearch(state), choices), state);
  }
  const state = benchState('?asset=missing&preset=missing&shadows=wrong', choices);
  assert.equal(state.asset, choices[0].id);
  assert.equal(state.preset, 'studio');
  assert.equal(state.shadows, false);
});

test('bóng thử dùng một đèn sẵn có và bật tắt sương không đổi preset nguồn', () => {
  const original = structuredClone(LIGHTING_PRESETS);
  const lights = [new THREE.DirectionalLight(), new THREE.PointLight()];
  lights[0].position.set(3, 5, 4);
  const handle = {
    preset: LIGHTING_PRESETS['street-night'],
    lights,
    update(preset) {
      this.preset = preset;
    },
  };
  const renderer = { shadowMap: {} };
  const bloom = {};
  const state = { preset: 'street-night', shadows: true, bloom: false, fog: false };
  assert.equal(applyBenchLighting(THREE, handle, renderer, bloom, state, 20), true);
  assert.equal(lights.filter((light) => light.castShadow).length, 1);
  assert.equal(lights[0].shadow.mapSize.x, 1024);
  assert.ok(lights[0].shadow.camera.right >= 20);
  assert.equal(handle.preset.fog, null);
  assert.equal(renderer.shadowMap.enabled, true);
  assert.equal(bloom.enabled, false);
  applyBenchLighting(THREE, handle, renderer, bloom, { ...state, shadows: false, fog: true }, 20);
  assert.equal(
    lights.some((light) => light.castShadow),
    false,
  );
  assert.deepEqual(handle.preset.fog, original['street-night'].fog);
  assert.deepEqual(LIGHTING_PRESETS, original);
});

test('đổi preset giải phóng shadow map cũ và nhận biết preset không có đèn trực tiếp', () => {
  let disposed = 0;
  const handle = {
    preset: LIGHTING_PRESETS.studio,
    lights: [{ shadow: { map: { dispose: () => disposed++ } } }],
    update(preset) {
      this.preset = preset;
      this.lights = [];
    },
  };
  const state = { preset: 'showcase-baked', shadows: true, bloom: true, fog: true };
  assert.equal(applyBenchLighting(THREE, handle, { shadowMap: {} }, {}, state, 3), false);
  assert.equal(disposed, 1);
});

test('chỉ trả kết quả sau 30 giây và bắt đầu phép đo mới khi đặt lại', async () => {
  const { createFrameMeasurement } = await import('../library/shared/lighting-data.mjs');
  assert.equal(typeof createFrameMeasurement, 'function');
  const measurement = createFrameMeasurement();
  assert.equal(measurement.sample(0), null);
  assert.equal(measurement.sample(10000), null);
  assert.equal(measurement.sample(20000), null);
  const result = measurement.sample(30000);
  assert.equal(result.duration, 30000);
  assert.equal(result.frames, 3);
  assert.equal(result.p95, 10000);
  measurement.reset();
  assert.equal(measurement.sample(60000), null);
  assert.equal(measurement.sample(70000), null);
});
