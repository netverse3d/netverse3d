import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildDistrict } from '../../runtime/district-scene.mjs';
import { validateCityMap } from '../../runtime/generated/district-validators.mjs';
import { kitNameOf, modelUrl } from '../../runtime/model-source.mjs';
import { cityStatistics } from './city-data.mjs';

export function createCityLoader({
  THREE,
  config,
  sections,
  base,
  readJson,
  createLoader,
  ownsLoadedModels = !createLoader,
}) {
  base = base.replace(/\/$/, '');
  const kitUrls = new Map(
    config.kits.map((kit) => [modelUrl(kit.file, { config, base }), kitNameOf(kit.file)]),
  );
  return async (id, signal) => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id))
      throw new RangeError(`Invalid city map identifier: ${id}`);
    signal.throwIfAborted();
    const map = await readJson(`${base}/city-maps/${id}.json`, { signal });
    signal.throwIfAborted();
    if (!validateCityMap(map))
      throw new TypeError(
        `Invalid city map ${id}: ${validateCityMap.errors[0].instancePath || '/'} ${validateCityMap.errors[0].message}`,
      );
    const refs = [
      ...new Set(map.districts.flatMap((district) => district.blocks.map(({ ref }) => ref))),
    ];
    const blocks = Object.fromEntries(
      await Promise.all(
        refs.map(async (ref) => [
          ref,
          await readJson(`${base}/blocks/${encodeURIComponent(ref)}.json`, { signal }),
        ]),
      ),
    );
    signal.throwIfAborted();
    const models = new Map();
    const sourceLoader = createLoader?.() ?? new GLTFLoader();
    const loader = {
      async loadAsync(url) {
        if (!kitUrls.has(url)) throw new RangeError(`Unregistered model URL: ${url}`);
        const result = await sourceLoader.loadAsync(url);
        models.set(kitUrls.get(url), result);
        return result;
      },
    };
    const handle = await buildDistrict(THREE, map, {
      blocks,
      config,
      base,
      signal,
      loader,
      ownsLoadedModels,
    });
    try {
      const statistics = cityStatistics(handle, map, { config, sections, models });
      return { handle, map, statistics };
    } catch (error) {
      handle.dispose();
      throw error;
    }
  };
}
