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
  { rule: 'model', pattern: /(?:'[^'\n]*\.glb'|"[^"\n]*\.glb"|`[^`\n]*\.glb`)/ },
];

export function sourceIssues(files, allowlist) {
  for (const entry of allowlist) {
    if (!entry.reason?.trim() || !(entry.match instanceof RegExp))
      throw new TypeError('allowlist entries require a match and reason');
  }
  return scanSources(files, SOURCE_RULES).filter(
    (issue) =>
      !allowlist.some((entry) => {
        entry.match.lastIndex = 0;
        return (
          entry.file.replaceAll('\\', '/') === issue.file &&
          entry.rule === issue.rule &&
          entry.match.test(
            readFileSync(issue.file, 'utf8')
              .split('\n')
              .slice(issue.line - 1, issue.line + 4)
              .join('\n'),
          )
        );
      }),
  );
}

export function sceneSourceFiles(root) {
  const runtime = join(root, 'packages/game-assets/runtime').replaceAll('\\', '/');
  const files = listSourceFiles(
    [join(root, 'apps/web-3d/src'), { path: runtime, recursive: false }],
    {
      extensions: ['.ts', '.tsx', '.mjs'],
      skip: (file) =>
        file === runtime + '/model-source.mjs' ||
        (file.startsWith(runtime) && file.endsWith('.test.mjs')),
    },
  );
  return [...files, join(root, 'packages/game-assets/library/street.html')];
}

export function sceneAllowlist(root) {
  return [
    {
      file: join(root, 'packages/game-assets/runtime/weather.mjs'),
      rule: 'geometry',
      match: /const geometry = new\s+THREE\.BufferGeometry\s*\(/,
      reason: 'rain particles vary at runtime',
    },
    {
      file: join(root, 'packages/game-assets/runtime/fireworks.mjs'),
      rule: 'geometry',
      match: /const geometry = new\s+THREE\.BufferGeometry\s*\(/,
      reason: 'firework particles use a separate convention',
    },
    {
      file: join(root, 'packages/game-assets/library/street.html'),
      rule: 'geometry',
      match:
        /(?:new\s+THREE\.BoxGeometry\(\s*anchor\.scale\[0\]|new\s+THREE\.SphereGeometry\(0\.18, 10, 8\)|new\s+THREE\.BufferGeometry\(\)\.setFromPoints\(lane\))/,
      reason: 'collision, waypoint and lane debug helpers',
    },
  ];
}
