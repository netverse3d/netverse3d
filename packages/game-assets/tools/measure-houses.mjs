import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { HOUSE_EXAMPLE_BLOCK, housePlan } from '../runtime/house-plan.mjs';
import { CITY_PERFORMANCE_BUDGET } from '../runtime/performance-budget.mjs';
import { coplanarOverlaps, partTriangles, placeTriangles } from './coplanar.mjs';
import { readGlb, readGlbBinary } from './lib.mjs';

const root = new URL('../', import.meta.url);

export function measureHouses(block = HOUSE_EXAMPLE_BLOCK) {
  const models = new Map();
  const sources = new Map();
  const placements = housePlan(block);
  const geometry = placements.map((item) => {
    if (!models.has(item.kit)) {
      const data = readFileSync(new URL(`exported/${item.kit}.glb`, root));
      models.set(item.kit, { gltf: readGlb(data), bin: readGlbBinary(data) });
    }
    const key = `${item.kit}/${item.part}`;
    if (!sources.has(key)) {
      const { gltf, bin } = models.get(item.kit);
      const triangles = partTriangles(gltf, bin, item.part);
      if (!triangles.length) throw new Error(`Missing model geometry: ${key}`);
      const node = gltf.nodes.find((candidate) => candidate.name === item.part);
      const primitives = (entry) =>
        (entry.mesh === undefined ? 0 : gltf.meshes[entry.mesh].primitives.length) +
        (entry.children ?? []).reduce((sum, child) => sum + primitives(gltf.nodes[child]), 0);
      sources.set(key, { triangles, primitives: primitives(node) });
    }
    return {
      ...item,
      label: `${item.lot}/${key}`,
      triangles: placeTriangles(sources.get(key).triangles, item.position, item.yaw),
      calls: sources.get(key).primitives,
    };
  });
  const buildings = [...new Set(geometry.map((item) => item.lot))].map((lot) => {
    const parts = geometry.filter((item) => item.lot === lot);
    return {
      lot,
      placements: parts.length,
      triangles: parts.reduce((sum, item) => sum + item.triangles.length, 0),
      calls: parts.reduce((sum, item) => sum + item.calls, 0),
    };
  });
  return {
    buildings,
    triangles: buildings.reduce((sum, item) => sum + item.triangles, 0),
    callsBeforeInstancing: buildings.reduce((sum, item) => sum + item.calls, 0),
    callsAfterInstancing: [...sources.values()].reduce((sum, item) => sum + item.primitives, 0),
    budget: { source: '#239', zoneTriangles: CITY_PERFORMANCE_BUDGET.zoneTriangles },
    overlaps: coplanarOverlaps(geometry, { acrossOnly: true }),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  console.log(JSON.stringify(measureHouses(), null, 2));
