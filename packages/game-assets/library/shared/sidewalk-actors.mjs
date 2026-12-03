import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const ACCESSORIES = ['backpack', 'cup', 'crate', 'glasses', 'headset'];

export function createStreetActor(model, clips) {
  const root = clone(model.scene);
  for (const name of ACCESSORIES) {
    const node = root.getObjectByName(name);
    if (node) node.visible = false;
  }
  const mixer = new THREE.AnimationMixer(root);
  const idle = mixer.clipAction(THREE.AnimationClip.findByName(clips, 'idle')).play();
  const walk = mixer.clipAction(THREE.AnimationClip.findByName(clips, 'walk')).play();
  let weight = 0;
  walk.setEffectiveWeight(weight);
  return {
    root,
    update({ x, y, z, yaw, walking }, delta) {
      root.position.set(x, y, z);
      root.rotation.y +=
        Math.atan2(Math.sin(yaw - root.rotation.y), Math.cos(yaw - root.rotation.y)) *
        (1 - Math.exp(-18 * delta));
      weight += (Number(walking) - weight) * (1 - Math.exp(-15 * delta));
      idle.setEffectiveWeight(1 - weight);
      walk.setEffectiveWeight(weight);
      mixer.update(delta);
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
      root.traverse((node) => {
        if (node.isSkinnedMesh) node.skeleton.dispose();
      });
      root.removeFromParent();
    },
  };
}
