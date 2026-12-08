import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { applyHeightFog, HEIGHT_FOG, lightingFor } from './lighting.mjs';
import { applyLandmarkGlow } from './landmark-look.mjs';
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
