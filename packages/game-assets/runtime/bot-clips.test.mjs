import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { botClips } from './bot-clips.mjs';

function fixture() {
  const player = { scene: new THREE.Group(), animations: [] };
  const source = new THREE.Bone();
  source.name = 'upperL';
  player.scene.add(source);
  const bot = { scene: new THREE.Group() };
  const target = new THREE.Bone();
  target.name = 'upperArmL';
  bot.scene.add(target);
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.4);
  for (const name of ['idle', 'walk']) {
    player.animations.push(
      new THREE.AnimationClip(name, 1, [
        new THREE.QuaternionKeyframeTrack(
          'upperL.quaternion',
          [0, 1],
          [0, 0, 0, 1, ...rotation.toArray()],
        ),
        new THREE.VectorKeyframeTrack('upperL.position', [0, 1], [0, 0, 0, 1, 0, 0]),
      ]),
    );
  }
  return { player, bot, source, target, rotation };
}

test('Chuyển clip đi và đứng sang xương robot, không kéo vị trí xương hoặc sửa clip nguồn', () => {
  const { player, bot, rotation } = fixture();
  const original = player.animations.map((clip) => clip.toJSON());
  const clips = botClips(THREE, bot, player);
  assert.deepEqual(
    clips.map((clip) => clip.name),
    ['idle', 'walk'],
  );
  for (const clip of clips) {
    assert.equal(clip.duration, 1);
    assert.equal(clip.tracks.length, 1);
    const track = clip.tracks[0];
    assert.equal(track.name, 'upperArmL.quaternion');
    assert.ok(new THREE.Quaternion().fromArray(track.values, 4).angleTo(rotation) < 0.001);
  }
  assert.deepEqual(
    player.animations.map((clip) => clip.toJSON()),
    original,
  );
});

test('Giữ tư thế nghỉ của robot khi hai bộ xương có tư thế gốc khác nhau', () => {
  const { player, bot, source, target } = fixture();
  source.rotation.set(0.2, 0.3, 0);
  target.rotation.set(-0.4, 0, 0.5);
  for (const clip of player.animations)
    clip.tracks[0].values.set([...source.quaternion.toArray(), ...source.quaternion.toArray()]);
  for (const clip of botClips(THREE, bot, player)) {
    for (const index of [0, 4]) {
      assert.ok(
        new THREE.Quaternion().fromArray(clip.tracks[0].values, index).angleTo(target.quaternion) <
          0.001,
      );
    }
  }
});

test('Báo rõ clip còn thiếu khi lấy nhầm mô hình LOD không có hoạt ảnh', () => {
  const { player, bot } = fixture();
  player.animations = [];
  assert.throws(() => botClips(THREE, bot, player), /Missing character clip: idle/);
});
