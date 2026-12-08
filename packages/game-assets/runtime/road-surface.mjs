export const ROAD_SURFACE = {
  dryRoughness: 0.85,
  wetRoughness: 0.15,
  dampShare: 0.3,
  puddle: { scale: [0.55, 1.1], detailScale: 3.1, detailWeight: 0.22, edge: [0.42, 0.65] },
  horizontal: [0.72, 0.98],
};

const fract = (value) => value - Math.floor(value);
const smoothstep = (edge0, edge1, value) => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const mix = (a, b, t) => a + (b - a) * t;

function noise(x, y) {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  const localX = x - cellX;
  const localY = y - cellY;
  const blendX = localX * localX * (3 - 2 * localX);
  const blendY = localY * localY * (3 - 2 * localY);
  return mix(
    mix(hash(cellX, cellY), hash(cellX + 1, cellY), blendX),
    mix(hash(cellX, cellY + 1), hash(cellX + 1, cellY + 1), blendX),
    blendY,
  );
}

export function puddleAt(x, z, surface = ROAD_SURFACE) {
  const { scale, detailScale, detailWeight, edge } = surface.puddle;
  const value =
    noise(x * scale[0], z * scale[1]) * (1 - detailWeight) +
    noise(x * detailScale, z * detailScale) * detailWeight;
  return smoothstep(edge[0], edge[1], value);
}

export function roadWetnessAt(x, z, wetness, surface = ROAD_SURFACE) {
  return wetness * (surface.dampShare + (1 - surface.dampShare) * puddleAt(x, z, surface));
}

export function roadRoughnessAt(x, z, wetness, surface = ROAD_SURFACE) {
  return mix(surface.dryRoughness, surface.wetRoughness, roadWetnessAt(x, z, wetness, surface));
}

export function calculateRoadRoughness(baseRoughness, wetness, surface = ROAD_SURFACE) {
  return Number(mix(baseRoughness, surface.wetRoughness, wetness).toFixed(4));
}

const glslFloat = (value) => (Number.isInteger(value) ? value.toFixed(1) : String(value));

export function puddleGlsl(surface = ROAD_SURFACE) {
  const { scale, detailScale, detailWeight, edge } = surface.puddle;
  return `float roadHash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}
float roadNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  vec2 blend = local * local * (3.0 - 2.0 * local);
  return mix(
    mix(roadHash(cell), roadHash(cell + vec2(1.0, 0.0)), blend.x),
    mix(roadHash(cell + vec2(0.0, 1.0)), roadHash(cell + vec2(1.0)), blend.x), blend.y);
}
float roadPuddle(vec2 point) {
  return smoothstep(${glslFloat(edge[0])}, ${glslFloat(edge[1])},
    roadNoise(point * vec2(${glslFloat(scale[0])}, ${glslFloat(scale[1])})) * ${glslFloat(1 - detailWeight)}
    + roadNoise(point * ${glslFloat(detailScale)}) * ${glslFloat(detailWeight)});
}`;
}

export function createWetRoadMaterial(
  surfaceMaterial,
  { wetness = 0, surface = ROAD_SURFACE } = {},
) {
  const road = surfaceMaterial.clone();
  road.name = `${surfaceMaterial.name}-wet-road`;
  road.roughness = surface.dryRoughness;
  road.userData.roadWetness = { value: wetness };
  road.userData.roadSurface = surface;
  const previous = surfaceMaterial.onBeforeCompile;
  const previousKey = surfaceMaterial.customProgramCacheKey();
  road.onBeforeCompile = (shader, renderer) => {
    previous?.call(road, shader, renderer);
    shader.uniforms.roadWetness = road.userData.roadWetness;
    shader.vertexShader =
      `varying vec3 vRoadWorld;\nvarying float vRoadUp;\n${shader.vertexShader}`.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vec4 roadWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
roadWorld = instanceMatrix * roadWorld;
#endif
vRoadWorld = (modelMatrix * roadWorld).xyz;
vRoadUp = normalize(mat3(modelMatrix) * objectNormal).y;`,
      );
    shader.fragmentShader =
      `varying vec3 vRoadWorld;\nvarying float vRoadUp;\nuniform float roadWetness;\n${puddleGlsl(surface)}\n${shader.fragmentShader}`.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float roadWet = roadWetness * (${glslFloat(surface.dampShare)} + ${glslFloat(1 - surface.dampShare)} * roadPuddle(vRoadWorld.xz))
  * smoothstep(${glslFloat(surface.horizontal[0])}, ${glslFloat(surface.horizontal[1])}, vRoadUp);
roughnessFactor = mix(roughnessFactor, ${glslFloat(surface.wetRoughness)}, roadWet);`,
      );
  };
  road.customProgramCacheKey = () => `${previousKey}:wet-road-v1`;
  return road;
}

export function setRoadWetness(material, wetness) {
  if (material?.userData?.roadWetness) material.userData.roadWetness.value = wetness;
}

export function useWetRoads(group, surfaceMaterial, isRoadPart, options = {}) {
  let road = null;
  group.traverse((object) => {
    if (!object.isMesh || object.material !== surfaceMaterial) return;
    const part = object.userData.part ?? object.parent?.userData?.part ?? object.name;
    if (!isRoadPart(part)) return;
    road ??= createWetRoadMaterial(surfaceMaterial, options);
    object.material = road;
  });
  return road;
}
