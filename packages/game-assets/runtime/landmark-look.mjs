import { kitNameOf } from './model-source.mjs';
import { EMISSIVE_SCALE, clampEmissiveIntensity } from './lighting.mjs';

export function kitGlowBoost(file, previewBoost = 1.1) {
  if (!['landmark-parts', 'tower-parts'].includes(kitNameOf(file))) return previewBoost;
  return clampEmissiveIntensity('neon', (EMISSIVE_SCALE.neon.default * previewBoost) / 1.1);
}

export function applyLandmarkGlow(glow, rows) {
  if (!glow) return;
  const windowRow = (rows.indexOf('screen') + 0.5) / rows.length;
  const tolerance = 0.5 / rows.length;
  const windowScale = EMISSIVE_SCALE.window.default / EMISSIVE_SCALE.neon.default;
  const previous = glow.onBeforeCompile;
  const previousKey = glow.customProgramCacheKey();
  glow.onBeforeCompile = (shader, renderer) => {
    previous?.call(glow, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      #ifdef USE_MAP
        if (abs(vMapUv.y - ${windowRow.toFixed(8)}) < ${tolerance.toFixed(8)}) {
          diffuseColor.rgb *= ${windowScale.toFixed(8)};
        }
      #endif`,
    );
  };
  glow.customProgramCacheKey = () => `${previousKey}:landmark-windows:${windowRow}:${tolerance}`;
}

export const LANDMARK_VIEWS = {
  'Chân tháp Vành Mây': { position: [12, 1.65, 43], target: [0, 3, 23] },
  'Vành Mây tầm trung': { position: [42, 84, 91], target: [0, 101, 0] },
  'Chân tháp Nhịp Trời': { position: [14, 1.65, 52], target: [0, 3, 30] },
  'Nhịp Trời tầm trung': { position: [52, 95, 105], target: [2, 115, 0] },
};

export const LANDMARK_GLOW_FOG = 0.35;

const FOG_MIX =
  /gl_FragColor\.rgb\s*=\s*mix\(\s*gl_FragColor\.rgb\s*,\s*fogColor\s*,\s*fogFactor\s*\)\s*;/;

export function applyLandmarkFogReach(material, litMask = '1.0') {
  if (!material) return;
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    if (!FOG_MIX.test(shader.fragmentShader))
      throw new Error('Landmark glow needs the city height fog mix');
    shader.uniforms.landmarkGlowFog = { value: LANDMARK_GLOW_FOG };
    shader.fragmentShader = `uniform float landmarkGlowFog;\n${shader.fragmentShader}`.replace(
      FOG_MIX,
      `gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor * mix(1.0, landmarkGlowFog, ${litMask}));`,
    );
  };
  material.customProgramCacheKey = () => `${previousKey}:landmark-fog-reach:${litMask}`;
}
