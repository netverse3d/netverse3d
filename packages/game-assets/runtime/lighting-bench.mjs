import { lightingFor } from './lighting.mjs';

export const REFERENCE_MATERIALS = {
  probe_gray_a: { color: 0x808080, roughness: 1, metalness: 0 },
  probe_chrome_a: { color: 0xffffff, roughness: 0.05, metalness: 1 },
  probe_ground_a: { color: 0x404040, roughness: 0.9, metalness: 0 },
};

export function applyBenchLighting(THREE, handle, renderer, bloomPass, state, extent) {
  const preset = lightingFor(state.preset);
  if (preset.id !== handle.preset.id) {
    for (const light of handle.lights) {
      light.shadow?.map?.dispose();
      light.shadow?.mapPass?.dispose();
    }
  }
  handle.update({ ...preset, fog: state.fog ? preset.fog : null });
  bloomPass.enabled = state.bloom;
  renderer.shadowMap.enabled = state.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let primary = null;
  for (const light of handle.lights) {
    light.castShadow = false;
    if (!primary && (light.isDirectionalLight || light.isPointLight)) primary = light;
  }
  if (!primary || !state.shadows) return Boolean(primary);
  primary.castShadow = true;
  primary.shadow.mapSize.set(1024, 1024);
  primary.shadow.bias = -0.0002;
  if (primary.isDirectionalLight) {
    const radius = Math.max(3, extent * 1.5);
    primary.position.normalize().multiplyScalar(radius * 3);
    Object.assign(primary.shadow.camera, {
      left: -radius,
      right: radius,
      top: radius,
      bottom: -radius,
      near: 0.1,
      far: radius * 8,
    });
    primary.shadow.camera.updateProjectionMatrix();
  }
  primary.shadow.needsUpdate = true;
  renderer.shadowMap.needsUpdate = true;
  return true;
}
