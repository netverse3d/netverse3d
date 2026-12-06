import { validateCityMap, validateStreetBlock } from './generated/district-validators.mjs';
import { cityMapIssues, cityPlan, mapBounds } from './city-map.mjs';
import { kitByName, modelUrl } from './model-source.mjs';
import { buildStreet } from './street-instancing.mjs';

const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function validateInput(validate, value, label) {
  if (validate(value)) return;
  const error = validate.errors[0];
  const property = error.params.missingProperty ?? error.params.additionalProperty;
  const path = property ? `${error.instancePath}/${property}` : error.instancePath;
  throw new TypeError(`Invalid ${label} at ${path || '/'}: ${error.message}`);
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

function disposeModels(results, released = new Set()) {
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
  validateInput(validateCityMap, map, 'city map');
  const checked = new Set();
  for (const district of map.districts) {
    for (const { ref } of district.blocks) {
      if (!blocks[ref] || checked.has(ref)) continue;
      validateInput(validateStreetBlock, blocks[ref], `street block ${ref}`);
      checked.add(ref);
    }
  }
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
  const received = [];
  const released = new Set();
  let stopped = false;
  const stop = () => {
    stopped = true;
    if (ownsLoadedModels) disposeModels(received, released);
  };
  const loading = Promise.all(
    entries.map(async ([name, { spec }]) => {
      try {
        const value = await modelLoader.loadAsync(modelUrl(spec.file, { config, base }));
        const result = { status: 'fulfilled', value };
        received.push(result);
        if (stopped && ownsLoadedModels) disposeModels([result], released);
        return result;
      } catch (error) {
        stop();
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
    stop();
    throw error;
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
  if (signal?.aborted) {
    stop();
    throw signal.reason ?? new Error('District build aborted');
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
    stop();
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
      stop();
    },
  };
}
