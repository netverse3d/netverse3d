import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { LIGHTING_PRESETS } from '../runtime/lighting.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(root, '..', '..');
const bindingFile = join(root, 'blender-craft.md');
const binding = () => readFileSync(bindingFile, 'utf8');
const quoted = () => [...binding().matchAll(/`([^`]+)`/g)].map((match) => match[1]);

test('the Blender craft binding file sits beside the asset sources', () => {
  assert.ok(existsSync(bindingFile), 'packages/game-assets/blender-craft.md is missing');
});

test('every path the binding file names exists in this package or the repo', () => {
  const paths = quoted().filter(
    (text) =>
      /^[\w.-]+\/[\w./*<>-]*$|^[\w-]+\.(?:json|md|mjs|py|html)$/.test(text) && !text.includes('<'),
  );
  assert.ok(paths.length >= 6, `expected the binding to name its files, found ${paths.length}`);
  for (const path of paths) {
    const plain = path.replace(/\/\*.*$/, '');
    assert.ok(
      existsSync(join(root, plain)) || existsSync(join(repo, plain)),
      `${path} does not exist`,
    );
  }
});

test('every pnpm command in the binding file is a script of the repo', () => {
  const scripts = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')).scripts;
  const commands = quoted().filter((text) => text.startsWith('pnpm '));
  assert.ok(commands.length >= 4);
  for (const command of commands) {
    const name = command.split(/\s+/)[1];
    assert.ok(scripts[name], `${command}: no script ${name}`);
  }
});

test('every lighting preset the binding file names is a real preset', () => {
  const named = binding().match(/^- Bộ đèn: (.*)$/m)?.[1] ?? '';
  const presets = [...named.matchAll(/`([a-z-]+)`/g)].map((match) => match[1]);
  assert.deepEqual(presets.sort(), Object.keys(LIGHTING_PRESETS).sort());
});
