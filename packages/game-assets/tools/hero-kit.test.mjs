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

const PROFILE_DIRECTIONS = `
import sys
sys.path.insert(0, ${JSON.stringify(PIPELINE)})
from hero_kit import HeroPart, ALL_ROWS
row = ALL_ROWS[0]
def volume(part):
    total = 0.0
    for face in part.bm.faces:
        points = [loop.vert.co for loop in face.loops]
        for i in range(1, len(points) - 1):
            total += points[0].dot(points[i].cross(points[i + 1])) / 6
    return total
for label, profile in (('up', [(0.001, 0.0, row), (0.1, 0.0, row), (0.1, 0.2, row), (0.001, 0.2, row)]),
                       ('down', [(0.001, 0.0, row), (0.1, 0.0, row), (0.1, -0.2, row), (0.001, -0.2, row)])):
    part = HeroPart(label)
    part.revolve((0, 0, 1), 'z', profile, segments=8)
    print('VOLUME', label, volume(part))
for label, outline in (('ccw', [(-1, 0), (1, 0), (1, 1), (-1, 1)]), ('cw', [(-1, 1), (1, 1), (1, 0), (-1, 0)])):
    part = HeroPart(label)
    part.prism_x(outline, 0, 2, row)
    print('VOLUME', label, volume(part))
`;

function runPython(t, source) {
  const dir = mkdtempSync(join(tmpdir(), 'hero-kit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const script = join(dir, 'probe.py');
  writeFileSync(script, source);
  const run = spawnSync(
    blender,
    ['-b', '--factory-startup', '--python-exit-code', '3', '-P', script],
    { encoding: 'utf8', timeout: 110000 },
  );
  assert.equal(run.status, 0, run.stdout + run.stderr);
  return run.stdout;
}

test(
  'khối dựng từ profile quay mặt ra ngoài dù profile đi lên hay đi xuống, ngược hay xuôi chiều kim đồng hồ',
  { skip: !hasBlender && 'Chưa cài Blender (đặt BLENDER_PATH).', timeout: 120000 },
  (t) => {
    const volumes = Object.fromEntries(
      [...runPython(t, PROFILE_DIRECTIONS).matchAll(/VOLUME (\w+) (\S+)/g)].map(
        ([, label, value]) => [label, Number(value)],
      ),
    );
    assert.deepEqual(Object.keys(volumes), ['up', 'down', 'ccw', 'cw']);
    for (const [label, value] of Object.entries(volumes))
      assert.ok(value > 0, `${label}: ${value}`);
  },
);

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
