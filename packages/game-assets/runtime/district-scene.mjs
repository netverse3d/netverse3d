import { Ajv2020 } from 'ajv/dist/2020.js';
import cityMapSchema from '../../contracts/world/v1/city-map.schema.json' with { type: 'json' };
import { cityMapIssues, cityPlan, mapBounds } from './city-map.mjs';
import { kitByName, modelUrl } from './model-source.mjs';
import { buildStreet } from './street-instancing.mjs';

const pair = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
const gridPair = (value) => pair(value) && value.every(Number.isInteger);
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const validateCityMap = new Ajv2020({ strict: false }).compile(cityMapSchema);
const invalid = (path) => {
  throw new TypeError(`Invalid city map at ${path}`);
};
const requireArray = (value, path) => {
  if (!Array.isArray(value)) invalid(path);
};
const requirePair = (value, path) => {
  if (!pair(value)) invalid(path);
};

function checkStructure(map) {
  if (!record(map) || typeof map.id !== 'string' || typeof map.name !== 'string')
    invalid('id/name');
  if (map.grid !== 4) invalid('grid');
  requireArray(map.districts, 'districts');
  if (!map.districts.length) invalid('districts');
  requireArray(map.pending ?? [], 'pending');
  for (const [index, pending] of (map.pending ?? []).entries()) {
    if (!record(pending) || !pending.kit || !pending.slot || !Number.isInteger(pending.issue))
      invalid(`pending[${index}]`);
  }
  for (const [di, district] of map.districts.entries()) {
    const path = `districts[${di}]`;
    if (!record(district) || typeof district.id !== 'string' || typeof district.name !== 'string')
      invalid(path);
    if (!gridPair(district.origin)) invalid(`${path}.origin`);
    for (const field of ['blocks', 'roads', 'junctions', 'lots'])
      requireArray(district[field], `${path}.${field}`);
    for (const [index, block] of district.blocks.entries()) {
      if (
        !record(block) ||
        typeof block.ref !== 'string' ||
        ![0, 90, 180, 270].includes(block.rotation)
      )
        invalid(`${path}.blocks[${index}]`);
      if (!gridPair(block.at)) invalid(`${path}.blocks[${index}].at`);
    }
    for (const [index, road] of district.roads.entries()) {
      if (
        !record(road) ||
        typeof road.id !== 'string' ||
        !['alley', 'two-lane', 'avenue'].includes(road.tier)
      )
        invalid(`${path}.roads[${index}]`);
      if (!gridPair(road.from)) invalid(`${path}.roads[${index}].from`);
      if (!gridPair(road.to)) invalid(`${path}.roads[${index}].to`);
      if (
        road.tier !== 'alley' &&
        (!record(road.lanes) ||
          !Number.isInteger(road.lanes.forward) ||
          !Number.isInteger(road.lanes.backward))
      )
        invalid(`${path}.roads[${index}].lanes`);
    }
    for (const [index, junction] of district.junctions.entries()) {
      const name = `${path}.junctions[${index}]`;
      if (!record(junction) || !['tee', 'cross'].includes(junction.kind)) invalid(name);
      if (!gridPair(junction.at)) invalid(`${name}.at`);
      requireArray(junction.arms, `${name}.arms`);
      for (const [ai, arm] of junction.arms.entries())
        if (
          !record(arm) ||
          !['north', 'east', 'south', 'west'].includes(arm.id) ||
          typeof arm.road !== 'string' ||
          !Number.isFinite(arm.stopLine)
        )
          invalid(`${name}.arms[${ai}]`);
      if (
        junction.signal !== null &&
        (!record(junction.signal) || !Array.isArray(junction.signal.order))
      )
        invalid(`${name}.signal`);
    }
    for (const [index, lot] of district.lots.entries()) {
      const name = `${path}.lots[${index}]`;
      if (
        !record(lot) ||
        typeof lot.id !== 'string' ||
        !['shop', 'empty', 'house', 'landmark', 'park'].includes(lot.kind) ||
        !['north', 'east', 'south', 'west'].includes(lot.facing)
      )
        invalid(name);
      if (!gridPair(lot.at)) invalid(`${name}.at`);
      if (!gridPair(lot.size) || lot.size.some((value) => value <= 0)) invalid(`${name}.size`);
      requireArray(lot.components, `${name}.components`);
      for (const [ci, component] of lot.components.entries()) {
        if (!record(component) || !component.kit || !component.slot || !component.variant)
          invalid(`${name}.components[${ci}]`);
        if (component.at !== undefined) requirePair(component.at, `${name}.components[${ci}].at`);
      }
    }
  }
}

function sourceMaterials(scene, names, owned) {
  const materials = {};
  for (const part of names) {
    const source = scene.getObjectByName(part);
    if (!source) throw new RangeError(`Missing model part ${part}`);
    source.traverse((mesh) => {
      if (!mesh.isMesh) return;
      if (!mesh.material?.name || Array.isArray(mesh.material))
        throw new TypeError(`Invalid material in model part ${part}`);
      if (!materials[mesh.material.name]) {
        const material = mesh.material.clone();
        materials[mesh.material.name] = material;
        owned.add(material);
      }
    });
  }
  return materials;
}

function disposeGroup(group, materials) {
  const disposed = new Set();
  group.traverse((object) => {
    if (object.isInstancedMesh) object.dispose();
    if (object.userData.ownedMaterial && !disposed.has(object.material)) {
      object.material.dispose();
      disposed.add(object.material);
    }
  });
  for (const material of materials) if (!disposed.has(material)) material.dispose();
  group.removeFromParent();
  group.clear();
}

function disposeModels(results) {
  const released = new Set();
  const release = (resource) => {
    if (resource?.dispose && !released.has(resource)) {
      released.add(resource);
      resource.dispose();
    }
  };
  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    result.value?.scene?.traverse((object) => {
      release(object.geometry);
      for (const material of [object.material].flat().filter(Boolean)) {
        for (const value of Object.values(material)) if (value?.isTexture) release(value);
        release(material);
      }
    });
  }
}

export async function buildDistrict(
  THREE,
  map,
  { blocks, config, base, loader, signal, ownsLoadedModels = !loader } = {},
) {
  if (
    !THREE?.Group ||
    !record(blocks) ||
    !record(config) ||
    !Array.isArray(config.kits) ||
    typeof base !== 'string'
  )
    throw new TypeError('buildDistrict requires THREE, blocks, assets config, and base URL');
  if (signal?.aborted) throw signal.reason ?? new Error('District build aborted');
  if (!validateCityMap(map)) {
    const error = validateCityMap.errors[0];
    const property =
      error.keyword === 'required'
        ? error.params.missingProperty
        : error.keyword === 'additionalProperties'
          ? error.params.additionalProperty
          : null;
    const path = property ? `${error.instancePath}/${property}` : error.instancePath;
    throw new TypeError(`Invalid city map at ${path || '/'}: ${error.message}`);
  }
  checkStructure(map);
  const issues = cityMapIssues(map, { blocks, config });
  if (issues.length) {
    const issue = issues[0];
    throw new RangeError(`Invalid city map: ${issue.code} at ${issue.path}`);
  }
  const plan = cityPlan(map, { blocks });
  const bounds = mapBounds(map, { blocks });
  if (Object.values(bounds).some((value) => !Number.isFinite(value)))
    throw new RangeError('Invalid city map: empty bounds');
  const groups = new Map();
  for (const placement of plan.placements) {
    const name = placement.kit;
    const spec = kitByName(config, name);
    const variant = placement.part.slice(`${placement.slot}_`.length);
    if (
      !spec ||
      !placement.part.startsWith(`${placement.slot}_`) ||
      !spec.slots?.[placement.slot]?.variants?.includes(variant)
    )
      throw new RangeError(`Unregistered component ${name}/${placement.part}`);
    if (!groups.has(name)) groups.set(name, { spec, placements: [] });
    groups.get(name).placements.push(placement);
  }
  if (signal?.aborted) throw signal.reason ?? new Error('District build aborted');
  const modelLoader =
    loader ?? new (await import('three/addons/loaders/GLTFLoader.js')).GLTFLoader();
  if (signal?.aborted) throw signal.reason ?? new Error('District build aborted');
  const entries = [...groups];
  const loading = Promise.allSettled(
    entries.map(async ([name, { spec }]) => {
      try {
        return await modelLoader.loadAsync(modelUrl(spec.file, { config, base }));
      } catch (error) {
        throw new Error(`Failed to load model ${name}: ${error.message}`, { cause: error });
      }
    }),
  );
  let onAbort;
  const cancelled = new Promise((_, reject) => {
    onAbort = () => reject(signal.reason ?? new Error('District build aborted'));
    signal?.addEventListener('abort', onAbort, { once: true });
    if (signal?.aborted) onAbort();
  });
  let settled;
  try {
    settled = await Promise.race([loading, cancelled]);
  } catch (error) {
    if (ownsLoadedModels) void loading.then(disposeModels);
    throw error;
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
  if (signal?.aborted) {
    if (ownsLoadedModels) disposeModels(settled);
    throw signal.reason ?? new Error('District build aborted');
  }
  const failed = settled.find((item) => item.status === 'rejected');
  if (failed) {
    if (ownsLoadedModels) disposeModels(settled);
    throw failed.reason;
  }
  const group = new THREE.Group();
  const materials = new Set();
  try {
    for (const [index, [name, { placements }]] of entries.entries()) {
      const scene = settled[index].value?.scene;
      if (!scene?.getObjectByName || !scene?.traverse)
        throw new TypeError(`Invalid model ${name}: missing scene`);
      const kitMaterials = sourceMaterials(
        scene,
        new Set(placements.map((item) => item.part)),
        materials,
      );
      group.add(buildStreet(THREE, scene, placements, kitMaterials));
    }
    if (signal?.aborted) throw signal.reason ?? new Error('District build aborted');
  } catch (error) {
    disposeGroup(group, materials);
    if (ownsLoadedModels) disposeModels(settled);
    throw error;
  }
  let disposed = false;
  return {
    group,
    bounds,
    placements: plan.placements,
    pendingPlacements: plan.pendingPlacements,
    dispose() {
      if (disposed) return;
      disposed = true;
      disposeGroup(group, materials);
      if (ownsLoadedModels) disposeModels(settled);
    },
  };
}
