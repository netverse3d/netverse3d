import { EMISSIVE_SCALE, NIGHT_SKY } from './lighting.mjs';

export function kitFacadeTexture(scene) {
  let atlas = null;
  scene.traverse((mesh) => {
    if (
      mesh.isMesh &&
      mesh.material?.name === 'decal' &&
      mesh.material.map?.name?.startsWith('facade-index-atlas')
    )
      atlas ??= mesh.material.map;
  });
  return atlas;
}

export function createFacadeMaterial(THREE, atlas, palette, rows, { litRatio = 1 / 3 } = {}) {
  if (!Number.isFinite(litRatio) || litRatio < 0 || litRatio > 1)
    throw new RangeError('Invalid window ratio');
  const map = atlas.clone();
  map.colorSpace = THREE.NoColorSpace;
  map.minFilter = THREE.NearestFilter;
  map.magFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;
  const windowRow = (rows.indexOf('screen') + 0.5) / rows.length;
  const warmRow = (rows.indexOf('warm_lamp') + 0.5) / rows.length;
  const glassRow = (rows.indexOf('soft') + 0.5) / rows.length;
  const material = new THREE.MeshStandardMaterial({
    name: 'decal',
    map,
    roughness: 0.16,
    metalness: 0.18,
    envMapIntensity: 1.4,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      facadePalette: { value: palette },
      facadePaletteRows: { value: rows.length },
      facadeWindowRow: { value: windowRow },
      facadeWarmRow: { value: warmRow },
      facadeGlassRow: { value: glassRow },
      facadeWindowIntensity: { value: EMISSIVE_SCALE.window.default },
      facadeLitRatio: { value: litRatio },
      facadeSkyColor: { value: new THREE.Color(NIGHT_SKY.glow) },
    });
    shader.fragmentShader = `uniform sampler2D facadePalette;
uniform float facadeWindowRow;
uniform float facadePaletteRows;
uniform float facadeWarmRow;
uniform float facadeGlassRow;
uniform float facadeWindowIntensity;
uniform float facadeLitRatio;
uniform vec3 facadeSkyColor;
${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
vec4 facadeIndex = texture2D(map, vMapUv);
float facadeGlass = step(0.24, facadeIndex.b);
float facadeRank = clamp((facadeIndex.b - 0.25) / 0.75, 0.0, 1.0);
float facadeLit = facadeGlass * step(facadeRank, facadeLitRatio);
float facadeRow = (floor(facadeIndex.g * facadePaletteRows) + 0.5) / facadePaletteRows;
vec3 facadeColor = texture2D(facadePalette, vec2(facadeIndex.r, facadeRow)).rgb;
float facadeWarm = step(abs(facadeRow - facadeWarmRow), 0.0001);
float facadeLightRow = mix(facadeWindowRow, facadeWarmRow, facadeWarm);
vec3 facadeLightColor = texture2D(facadePalette, vec2(facadeIndex.r, facadeLightRow)).rgb;
facadeColor = mix(facadeColor, texture2D(facadePalette, vec2(facadeIndex.r, facadeGlassRow)).rgb, facadeGlass);
diffuseColor.rgb *= mix(facadeColor, max(facadeColor, vec3(0.025, 0.035, 0.055)), facadeGlass);
totalEmissiveRadiance = facadeLightColor * facadeWindowIntensity * facadeLit;
`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.62, 0.16, facadeGlass);',
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.0, 0.18, facadeGlass);',
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <aomap_fragment>',
      `
#include <aomap_fragment>
float facadeFresnel = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);
vec3 facadeReflection = facadeSkyColor * 0.35 + facadeLightColor * 0.02;
reflectedLight.indirectSpecular += facadeGlass * (0.25 + 0.75 * facadeFresnel) * facadeReflection;
`,
    );
  };
  material.customProgramCacheKey = () => `facade-index-v1:${windowRow}:${warmRow}:${glassRow}`;
  return material;
}
