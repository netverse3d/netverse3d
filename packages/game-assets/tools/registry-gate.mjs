import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { cityMapIssues } from '../runtime/city-map.mjs';
import { blockIssues } from '../runtime/street-look.mjs';
import { checkRecipes, listRecipes } from './recipes.mjs';
import { listSourceFiles, scanSources } from './source-scan.mjs';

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

export const SOURCE_RULES = [
  { rule: 'geometry', pattern: /\bnew\s+(?:THREE\.)?\w*Geometry\s*\(/ },
  { rule: 'model', pattern: /(?:'[^'\n]*\.glb'|"[^"\n]*\.glb"|`[^`]*\.glb`)/ },
];

export function sourceIssues(files, allowlist) {
  for (const entry of allowlist) {
    if (!entry.reason?.trim() || !(entry.match instanceof RegExp))
      throw new TypeError('allowlist entries require a match and reason');
  }
  const offsets = new Map();
  return scanSources(files, SOURCE_RULES).filter((issue) => {
    const lines = readFileSync(issue.file, 'utf8').split('\n');
    const key = JSON.stringify([issue.file, issue.rule, issue.line]);
    const line = lines[issue.line - 1];
    const index = line.indexOf(issue.match, offsets.get(key) ?? 0);
    offsets.set(key, index + issue.match.length);
    const excerpt = [line.slice(index), ...lines.slice(issue.line, issue.line + 4)].join('\n');
    return !allowlist.some((entry) => {
      entry.match.lastIndex = 0;
      return (
        entry.file.replaceAll('\\', '/') === issue.file &&
        entry.rule === issue.rule &&
        entry.match.test(excerpt)
      );
    });
  });
}

export function sceneSourceFiles(root) {
  const runtime = join(root, 'packages/game-assets/runtime').replaceAll('\\', '/');
  const web = listSourceFiles([join(root, 'apps/web-3d/src')], { extensions: ['.ts', '.tsx'] });
  const files = listSourceFiles([{ path: runtime, recursive: false }], {
    extensions: ['.mjs'],
    skip: (file) => file === runtime + '/model-source.mjs' || file.endsWith('.test.mjs'),
  });
  return [...web, ...files, join(root, 'packages/game-assets/library/street.html')];
}

export function sceneAllowlist(root) {
  return [
    {
      file: join(root, 'packages/game-assets/runtime/weather.mjs'),
      rule: 'geometry',
      match: /^new\s+THREE\.BufferGeometry\s*\(\)/,
      reason: 'rain particles vary at runtime',
    },
    {
      file: join(root, 'packages/game-assets/runtime/fireworks.mjs'),
      rule: 'geometry',
      match: /^new\s+THREE\.BufferGeometry\s*\(\)/,
      reason: 'firework particles use a separate convention',
    },
    {
      file: join(root, 'packages/game-assets/library/street.html'),
      rule: 'geometry',
      match:
        /^(?:new\s+THREE\.BoxGeometry\(\s*anchor\.scale\[0\]|new\s+THREE\.SphereGeometry\(0\.18, 10, 8\)|new\s+THREE\.BufferGeometry\(\)\.setFromPoints\(lane\))/,
      reason: 'collision, waypoint and lane debug helpers',
    },
  ];
}
