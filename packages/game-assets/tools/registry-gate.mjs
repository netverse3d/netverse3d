import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { cityMapIssues } from '../runtime/city-map.mjs';
import { blockIssues } from '../runtime/street-look.mjs';
import { checkRecipes, listRecipes } from './recipes.mjs';

function jsonFiles(root, folder) {
  const path = join(root, folder);
  if (!existsSync(path)) return [];
  return readdirSync(path)
    .filter((name) => name.endsWith('.json'))
    .map((name) => join(path, name));
}

function dataAtPath(data, path) {
  return path
    .replaceAll('[', '.')
    .replaceAll(']', '')
    .split('.')
    .reduce((value, part) => value?.[part], data);
}

function partName(item) {
  return item?.kit && item?.slot
    ? `${item.kit}/${item.slot}${item.variant ? `_${item.variant}` : ''}`
    : '';
}

export function dataIssues({ root, config }) {
  const issues = [];
  const blockFiles = jsonFiles(root, 'blocks');
  const blocks = Object.fromEntries(
    blockFiles.map((file) => {
      const block = JSON.parse(readFileSync(file, 'utf8'));
      return [block.id, block];
    }),
  );
  const kit = config.kits.find((item) => item.file === 'street-parts.glb');
  for (const file of blockFiles) {
    const block = JSON.parse(readFileSync(file, 'utf8'));
    for (const message of blockIssues(block, kit).filter((item) =>
      item.includes('is not in the street kit'),
    )) {
      const part = message.split(' ')[0];
      issues.push({
        file,
        name: `${block.id}: street-parts/${part}`,
        code: 'unregistered',
        message,
      });
    }
  }
  for (const file of jsonFiles(root, 'city-maps')) {
    const map = JSON.parse(readFileSync(file, 'utf8'));
    for (const issue of cityMapIssues(map, { blocks, config }).filter((item) =>
      ['unregistered', 'pending-resolved'].includes(item.code),
    )) {
      const item = dataAtPath(map, issue.path);
      const name = partName(item) || (item?.kind === 'cross' ? 'street-parts/road_d' : issue.path);
      issues.push({ file, name, code: issue.code, message: `${issue.code}: ${name}` });
    }
  }
  const files = listRecipes(root);
  for (const message of checkRecipes(root, config)) {
    const label = message.split(':')[0];
    const file =
      files.find((path) => basename(path, '.json') === label || basename(path) === label) ??
      join(root, 'recipes/index.json');
    issues.push({ file, name: label, code: 'recipe-invalid', message });
  }
  return issues;
}
