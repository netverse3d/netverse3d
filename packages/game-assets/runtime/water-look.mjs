export const WATER_LOOK = {
  roughness: 0.06,
  metalness: 0,
  environmentIntensity: 1.35,
  tint: '#8fb6d6',
};

export function isWaterPart(root) {
  return root?.name === 'water_a';
}

export function createWaterLook(THREE, root, values = WATER_LOOK) {
  const owned = [];
  if (isWaterPart(root)) {
    root.traverse((object) => {
      if (!object.isMesh) return;
      const material = object.material.clone();
      material.roughness = values.roughness;
      material.metalness = values.metalness;
      material.envMapIntensity = values.environmentIntensity;
      material.color.multiply(new THREE.Color(values.tint));
      object.material = material;
      owned.push(material);
    });
  }
  return {
    dispose() {
      for (const material of owned) material.dispose();
    },
  };
}
