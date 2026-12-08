import { readFileSync } from 'node:fs';
import { towerBatches, towerBatchStats } from '../runtime/tower-assembly.mjs';
import { MIDRISE_EXAMPLES, TOWER_EXAMPLES, towerPlan } from '../runtime/tower-plan.mjs';
import { readGlb } from './lib.mjs';
import { towerPrimitives } from './tower-metrics.mjs';

const root = new URL('../', import.meta.url);
const config = JSON.parse(readFileSync(new URL('assets.config.json', root)));
const kit = config.kits.find(({ file }) => file === 'tower-parts.glb');
const gltf = readGlb(readFileSync(new URL(`exported/${kit.file}`, root)));
const primitives = towerPrimitives(gltf, kit);
const examples = process.argv.includes('--complex') ? TOWER_EXAMPLES : MIDRISE_EXAMPLES;
const result = examples.map((recipe) => ({
  floors: recipe.podium.floors + Math.max(...recipe.towers.map(({ floors }) => floors)),
  palette: recipe.palette,
  ...Object.fromEntries(
    ['near', 'far'].map((level) => {
      const plan = towerPlan(recipe).map(([part, position, yaw]) => [
        level === 'far'
          ? `${part}_${kit.slots[part.slice(0, part.lastIndexOf('_'))].lod.suffix}`
          : part,
        position,
        yaw,
      ]);
      return [level, towerBatchStats(towerBatches(plan, primitives))];
    }),
  ),
}));
console.log(JSON.stringify(result, null, 2));
