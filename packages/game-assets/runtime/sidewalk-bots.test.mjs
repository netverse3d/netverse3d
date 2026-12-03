import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createSidewalkBots } from './sidewalk-bots.mjs';
import { sidewalkCrossings, sidewalkHeight } from './sidewalk-crossings.mjs';
import { canCross } from './signal-phases.mjs';

const alley = JSON.parse(readFileSync(new URL('../blocks/hem-mau.json', import.meta.url)));

test('Bot đi và dừng trên vỉa hè hẻm mẫu, giữ khoảng cách khi chạy nhiều vòng', () => {
  const { poses, update } = createSidewalkBots(alley);
  assert.equal(poses.length, 2);
  const visited = poses.map(() => new Set());
  const rested = poses.map(() => false);
  for (let frame = 0; frame < 1800; frame += 1) {
    update(1 / 30);
    for (const [index, pose] of poses.entries()) {
      assert.ok(pose.x >= -8 && pose.x <= 8);
      assert.ok(pose.z >= 2 && pose.z <= 3);
      assert.equal(pose.y, 0.15);
      visited[index].add(Math.floor(pose.x));
      rested[index] ||= !pose.walking;
    }
    assert.ok(Math.hypot(poses[0].x - poses[1].x, poses[0].z - poses[1].z) >= 0.52);
  }
  assert.ok(visited.every((sections) => sections.size >= 14));
  assert.ok(rested.every(Boolean));
});

test('Bot nhường người chơi và tiếp tục đi khi lối trống', () => {
  const block = { ...alley, sidewalks: alley.sidewalks.slice(0, 1) };
  const {
    poses: [bot],
    update,
  } = createSidewalkBots(block);
  const player = { x: bot.x + 1, z: bot.z };
  for (let frame = 0; frame < 30; frame += 1) update(1 / 30, player);
  assert.ok(player.x - bot.x >= 0.85);
  assert.ok(player.x - bot.x < 0.9);
  assert.equal(bot.walking, false);
  for (let frame = 0; frame < 120; frame += 1) update(1 / 30);
  assert.ok(bot.x > player.x);
});

test('Bot không nối hai đoạn vỉa hè qua ô bị thiếu hoặc qua lòng đường', () => {
  const block = {
    ...alley,
    sidewalks: [alley.sidewalks[0], alley.sidewalks[2], { cell: [0, 2], side: 'south' }],
  };
  const { poses, update } = createSidewalkBots(block);
  assert.equal(poses.length, 3);
  for (let frame = 0; frame < 600; frame += 1) {
    update(1 / 30);
    assert.ok(poses[0].x < -4 && poses[0].z < 3);
    assert.ok(poses[1].x > 0 && poses[1].x < 4 && poses[1].z < 3);
    assert.ok(poses[2].x < -4 && poses[2].z > 5);
  }
  assert.deepEqual(createSidewalkBots({ ...block, sidewalks: [] }).poses, []);
});

const map = JSON.parse(readFileSync(new URL('../city-maps/khu-mau.json', import.meta.url)));
const junction = map.districts[0].junctions[0];
const layout = sidewalkCrossings(junction, { position: [10, 4], grid: map.grid });

for (const player of [null, { x: 0, z: 2.5 }, { x: 6, z: 2.5 }, { x: 6, z: 5.5 }]) {
  test(`Bot chạy 10 phút, giữ khoảng cách và không kẹt ${player ? `khi người chơi đứng tại ${player.x}, ${player.z}` : 'khi không có người chơi'}`, () => {
    const { poses, update } = createSidewalkBots(alley, layout);
    const stats = poses.map((pose) => ({
      previous: { ...pose },
      travelled: 0,
      stopped: 0,
      crossings: 0,
      redDuringCrossing: false,
      completedOnRed: 0,
    }));
    for (let frame = 1; frame <= 18000; frame += 1) {
      const time = frame / 30;
      update(1 / 30, player, time);
      for (const [index, pose] of poses.entries()) {
        const stat = stats[index];
        const distance = Math.hypot(pose.x - stat.previous.x, pose.z - stat.previous.z);
        stat.travelled += distance;
        stat.stopped = distance < 1e-6 ? stat.stopped + 1 / 30 : 0;
        assert.ok(stat.stopped < 11, `bot ${index} đứng ${stat.stopped} giây tại ${time}`);
        assert.ok(Math.abs(pose.y - sidewalkHeight(pose.x, pose.z, layout.crossings)) < 1e-9);
        if (player) assert.ok(Math.hypot(pose.x - player.x, pose.z - player.z) >= 0.85);
        if (pose.crossing && !stat.previous.crossing) {
          assert.ok(canCross(layout.plan, pose.crossing, time));
          stat.crossings += 1;
          stat.redDuringCrossing = false;
        }
        if (pose.crossing) {
          assert.equal(pose.crossing, layout.crossings[0].id);
          assert.ok(pose.x >= 5.72 && pose.x <= 6.28);
          assert.ok(pose.z >= 2.78 - 1e-9 && pose.z <= 5.22 + 1e-9);
          if (stat.previous.crossing)
            assert.equal(Math.sign(pose.z - stat.previous.z), Math.sign(Math.cos(pose.yaw)));
          stat.redDuringCrossing ||= !canCross(layout.plan, pose.crossing, time);
        } else {
          const north = pose.x >= -8 && pose.x <= 8 && pose.z >= 2 && pose.z <= 3;
          const south = pose.x >= 5 && pose.x <= 7 && pose.z >= 5 && pose.z <= 6;
          assert.ok(north || south, `bot ${index} đi ngoài vỉa hè hoặc vạch tại ${time}`);
          if (stat.previous.crossing && stat.redDuringCrossing) stat.completedOnRed += 1;
        }
        stat.previous = { ...pose };
      }
      assert.ok(Math.hypot(poses[0].x - poses[1].x, poses[0].z - poses[1].z) >= 0.52);
    }
    assert.ok(stats.every((stat) => stat.travelled > 250));
    if (!player || player.x === 0) {
      assert.ok(stats.some((stat) => stat.crossings >= 20));
      assert.ok(stats.some((stat) => stat.completedOnRed > 0));
    }
  });
}

test('Không nhận vạch chưa đăng ký trong nút giao', () => {
  assert.throws(
    () =>
      createSidewalkBots(alley, {
        ...layout,
        crossings: [{ ...layout.crossings[0], id: 'missing' }],
      }),
    /not registered/,
  );
});
