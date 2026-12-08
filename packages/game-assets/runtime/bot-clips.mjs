const PLAYER_BONES = {
  upperArmL: 'upperL',
  upperArmR: 'upperR',
  foreArmL: 'foreL',
  foreArmR: 'foreR',
};
const STREET_CLIPS = ['idle', 'walk'];

export function botClips(THREE, bot, player) {
  const bindings = new Map();
  bot.scene.traverse((target) => {
    if (!target.isBone) return;
    const source = player.scene.getObjectByName(PLAYER_BONES[target.name] ?? target.name);
    if (!source?.isBone) return;
    const basis = target
      .getWorldQuaternion(new THREE.Quaternion())
      .invert()
      .multiply(source.getWorldQuaternion(new THREE.Quaternion()));
    bindings.set(source.name, {
      name: target.name,
      basis,
      inverseBasis: basis.clone().invert(),
      sourceRest: source.quaternion.clone().invert(),
      targetRest: target.quaternion.clone(),
    });
  });

  const rotation = new THREE.Quaternion();
  return STREET_CLIPS.map((name) => {
    const clip = THREE.AnimationClip.findByName(player.animations, name);
    if (!clip) throw new RangeError(`Missing character clip: ${name}`);
    const tracks = clip.tracks.flatMap((track) => {
      const binding = bindings.get(track.name.replace(/\.quaternion$/, ''));
      if (!binding || track.ValueTypeName !== 'quaternion') return [];
      const { sourceRest, targetRest, basis, inverseBasis } = binding;
      const values = track.values.slice();
      for (let index = 0; index < values.length; index += 4) {
        rotation
          .fromArray(values, index)
          .premultiply(sourceRest)
          .premultiply(basis)
          .multiply(inverseBasis)
          .premultiply(targetRest)
          .normalize()
          .toArray(values, index);
      }
      return [new THREE.QuaternionKeyframeTrack(binding.name + '.quaternion', track.times, values)];
    });
    return new THREE.AnimationClip(name, clip.duration, tracks);
  });
}
