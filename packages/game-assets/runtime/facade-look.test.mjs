import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createFacadeMaterial, kitFacadeTexture } from './facade-look.mjs';
import { EMISSIVE_SCALE } from './lighting.mjs';

test('atlas chỉ số giữ màu dữ liệu, kính nhận môi trường và cửa sáng dùng thang chung', () => {
  const atlas = new THREE.Texture();
  atlas.name = 'facade-index-atlas';
  atlas.colorSpace = THREE.SRGBColorSpace;
  const palette = new THREE.Texture();
  const material = createFacadeMaterial(THREE, atlas, palette, [
    'wall',
    'soft',
    'screen',
    'warm_lamp',
  ]);
  assert.notEqual(material.map, atlas);
  assert.equal(atlas.colorSpace, THREE.SRGBColorSpace);
  assert.equal(material.map.colorSpace, THREE.NoColorSpace);
  assert.equal(material.map.magFilter, THREE.NearestFilter);
  assert.equal(material.map.generateMipmaps, false);
  assert.ok(material.envMapIntensity >= 1);
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  };
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.facadePalette.value, palette);
  assert.equal(shader.uniforms.facadeWindowIntensity.value, EMISSIVE_SCALE.window.default);
  assert.equal(shader.uniforms.facadeLitRatio.value, 1 / 3);
  assert.ok(shader.fragmentShader.includes('roughnessFactor'));
  material.map.dispose();
  material.dispose();
});

test('chỉ nhận atlas mặt tiền đã đánh tên, không nhầm decal biển hiệu', () => {
  const scene = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  mesh.material.name = 'decal';
  mesh.material.map = new THREE.Texture();
  mesh.material.map.name = 'other-sign';
  scene.add(mesh);
  assert.equal(kitFacadeTexture(scene), null);
  mesh.material.map.name = 'facade-index-atlas';
  assert.equal(kitFacadeTexture(scene), mesh.material.map);
});
