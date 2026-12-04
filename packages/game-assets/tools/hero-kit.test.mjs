import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { findBlender } from './blender.mjs';

const PIPELINE = resolve(import.meta.dirname, '..', 'pipeline');
const blender = findBlender();
const hasBlender = !spawnSync(blender, ['--version'], { stdio: 'ignore' }).error;

const CLOSED_TUBE = `
import sys
sys.path.insert(0, ${JSON.stringify(PIPELINE)})
from hero_kit import HeroPart, rounded_rect, ALL_ROWS
part = HeroPart('ring')
points = [(x, y, 0.3) for x, y in rounded_rect(0, 0, 0.2, 0.2, 0.05)]
part.tube(points, 0.016, ALL_ROWS[0], sides=8, closed=True)
open_edges = sum(1 for edge in part.bm.edges if len(edge.link_faces) != 2)
print('TUBE', len(points), len(part.bm.verts), open_edges)
`;

test(
  'ống kín nối vòng cuối về vòng đầu: không có đỉnh trùng, không có cạnh hở',
  { skip: !hasBlender && 'Chưa cài Blender (đặt BLENDER_PATH).', timeout: 120000 },
  (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'hero-kit-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const script = join(dir, 'closed_tube.py');
    writeFileSync(script, CLOSED_TUBE);
    const run = spawnSync(
      blender,
      ['-b', '--factory-startup', '--python-exit-code', '3', '-P', script],
      { encoding: 'utf8', timeout: 110000 },
    );
    assert.equal(run.status, 0, run.stdout + run.stderr);
    const [, points, verts, openEdges] = run.stdout.match(/TUBE (\d+) (\d+) (\d+)/).map(Number);
    assert.equal(points, 16);
    assert.equal(verts, points * 8);
    assert.equal(openEdges, 0);
  },
);
