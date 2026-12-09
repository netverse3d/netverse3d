import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { applyHeightFog, HEIGHT_FOG, lightingFor } from './lighting.mjs';
import { LANDMARK_GLOW_FOG, applyLandmarkFogReach, applyLandmarkGlow } from './landmark-look.mjs';
import { createFacadeMaterial } from './facade-look.mjs';

test('sương theo chiều cao giữ shader trước đó và thang phát sáng khi ghép hiệu ứng tháp', () => {
  const material = new THREE.MeshBasicMaterial();
  let previousCalls = 0;
  material.onBeforeCompile = () => previousCalls++;
  applyHeightFog(material);
  applyLandmarkGlow(material, ['body', 'screen', 'strip']);
  const shader = { ...THREE.ShaderLib.basic, uniforms: {} };
  material.onBeforeCompile(shader);
  assert.equal(previousCalls, 1);
  assert.deepEqual(shader.uniforms.cityHeightFog.value, [24, 160, 120, 1200]);
  assert.ok(shader.vertexShader.includes('instanceMatrix * cityFogPosition'));
  assert.ok(shader.fragmentShader.includes('diffuseColor.rgb *='));
  assert.ok(shader.fragmentShader.includes('mix(fogFar, max(fogFar, cityHeightFog.w)'));
  assert.ok(material.customProgramCacheKey().includes('height-fog-v1'));
  assert.ok(material.customProgramCacheKey().includes('landmark-windows:'));
});

test('tháp dùng cùng màu sương và giữ khoảng sương chuẩn ở chân dưới 24 m', () => {
  const street = lightingFor('street-night');
  assert.ok(HEIGHT_FOG.base > 4.45);
  assert.ok(HEIGHT_FOG.top < 191.4);
  assert.ok(HEIGHT_FOG.far > 461.2 && HEIGHT_FOG.far > street.fog.far);
  for (const source of ['standard', 'basic']) {
    const material =
      source === 'standard' ? new THREE.MeshStandardMaterial() : new THREE.MeshBasicMaterial();
    applyHeightFog(material);
    const shader = { ...THREE.ShaderLib[source], uniforms: {} };
    material.onBeforeCompile(shader);
    assert.ok(shader.fragmentShader.includes('mix(gl_FragColor.rgb, fogColor, fogFactor)'));
    assert.ok(shader.fragmentShader.includes('mix(fogNear, max(fogNear, cityHeightFog.z)'));
  }
});

test('sương không xoá bộ giải mã atlas và phát sáng cửa kính', () => {
  const material = createFacadeMaterial(THREE, new THREE.Texture(), new THREE.Texture(), [
    'wall',
    'soft',
    'screen',
    'warm_lamp',
  ]);
  applyHeightFog(material);
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.facadeLitRatio.value, 1 / 3);
  assert.ok(shader.uniforms.cityHeightFog);
  assert.ok(shader.fragmentShader.includes('totalEmissiveRadiance = facadeLightColor'));
  assert.ok(shader.fragmentShader.includes('facadeFresnel'));
  material.map.dispose();
  material.dispose();
});

test('cửa sáng của hai tháp điểm nhấn chỉ chịu một phần sương, vật liệu khác giữ nguyên', () => {
  const glow = new THREE.MeshBasicMaterial();
  applyHeightFog(glow);
  applyLandmarkGlow(glow, ['body', 'screen', 'strip']);
  applyLandmarkFogReach(glow);
  const shader = { ...THREE.ShaderLib.basic, uniforms: {} };
  glow.onBeforeCompile(shader);
  assert.equal(shader.uniforms.landmarkGlowFog.value, LANDMARK_GLOW_FOG);
  assert.ok(LANDMARK_GLOW_FOG > 0 && LANDMARK_GLOW_FOG < 1);
  assert.ok(shader.fragmentShader.includes('fogFactor * mix(1.0, landmarkGlowFog, 1.0)'));
  assert.ok(shader.fragmentShader.includes('uniform float landmarkGlowFog;'));
  assert.ok(shader.fragmentShader.includes('diffuseColor.rgb *='));
  assert.ok(glow.customProgramCacheKey().includes('landmark-fog-reach'));

  const wall = new THREE.MeshBasicMaterial();
  applyHeightFog(wall);
  const plain = { ...THREE.ShaderLib.basic, uniforms: {} };
  wall.onBeforeCompile(plain);
  assert.ok(!plain.fragmentShader.includes('landmarkGlowFog'));
});

test('từ chối gắn hệ số sương khi shader không có bước trộn sương', () => {
  const glow = new THREE.MeshBasicMaterial();
  applyLandmarkFogReach(glow);
  const shader = { vertexShader: '', fragmentShader: 'void main() {}', uniforms: {} };
  assert.throws(() => glow.onBeforeCompile(shader), /fog/);
});

test('ô kính tối của mặt tiền tháp vẫn chịu đủ sương, chỉ ô đang sáng xuyên sương', () => {
  const material = createFacadeMaterial(THREE, new THREE.Texture(), new THREE.Texture(), [
    'wall',
    'soft',
    'screen',
    'warm_lamp',
  ]);
  applyHeightFog(material);
  applyLandmarkFogReach(material, 'facadeLit');
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
  material.onBeforeCompile(shader);
  const body = shader.fragmentShader;
  assert.ok(body.includes('fogFactor * mix(1.0, landmarkGlowFog, facadeLit)'));
  assert.ok(body.indexOf('float facadeLit') < body.indexOf('landmarkGlowFog, facadeLit'));
  assert.ok(material.customProgramCacheKey().includes('landmark-fog-reach:facadeLit'));
  material.map.dispose();
  material.dispose();
});
