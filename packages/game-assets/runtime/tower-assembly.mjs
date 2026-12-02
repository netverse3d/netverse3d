import { towerPlan } from './tower-plan.mjs';

const REPEATED = /^tower_(apartment|office|corner|glass|louver|technical)_/;

export function towerBatches(plan, primitivesByPart) {
  const repeated = new Map();
  const fixed = new Map();
  const frequency = new Map();
  for (const [part] of plan) frequency.set(part, (frequency.get(part) ?? 0) + 1);
  for (const [part, position, yaw] of plan) {
    const primitives = primitivesByPart[part];
    if (!primitives?.length) throw new Error(`kit has no geometry for ${part}`);
    for (const [index, primitive] of primitives.entries()) {
      const instance =
        REPEATED.test(part) && (!part.startsWith('tower_technical_') || frequency.get(part) >= 8);
      const key = instance ? `${part}:${index}` : primitive.material;
      const groups = instance ? repeated : fixed;
      if (!groups.has(key))
        groups.set(key, {
          mode: instance ? 'instance' : 'merged',
          material: primitive.material,
          items: [],
        });
      groups.get(key).items.push({ primitive, position, yaw });
    }
  }
  return [...repeated.values(), ...fixed.values()];
}

export function towerBatchStats(batches) {
  return {
    triangles: batches.reduce(
      (sum, batch) =>
        sum + batch.items.reduce((total, { primitive }) => total + primitive.triangles, 0),
      0,
    ),
    calls: batches.length,
  };
}

export function towerRenderStats(object) {
  const stats = { triangles: 0, calls: 0 };
  object.traverseVisible((mesh) => {
    if (!mesh.isMesh) return;
    stats.triangles +=
      ((mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3) *
      (mesh.isInstancedMesh ? mesh.count : 1);
    stats.calls += Array.isArray(mesh.material) ? mesh.geometry.groups.length : 1;
  });
  return stats;
}

export function disposeTower(object) {
  object.traverse((mesh) => {
    if (mesh.userData.towerOwnedGeometry) mesh.geometry.dispose();
    if (mesh.isInstancedMesh) mesh.dispose();
  });
  object.clear();
}

export function buildTower(
  THREE,
  kitScene,
  recipe,
  materials,
  { slots, mergeGeometries, lod = 'auto' },
) {
  if (!['auto', 'near', 'far'].includes(lod)) throw new Error('Unknown tower LOD mode');
  const plan = towerPlan({ ...recipe, origin: [0, 0, 0] });
  const specs = plan.map(([part]) => slots[part.slice(0, part.lastIndexOf('_'))]?.lod);
  if (specs.some((spec) => !spec || spec.distance !== specs[0].distance)) {
    throw new Error('Tower modules must declare a common LOD distance');
  }
  const group = new THREE.LOD();
  group.position.fromArray(recipe.origin ?? [0, 0, 0]);
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const unit = new THREE.Vector3(1, 1, 1);
  const transform = new THREE.Matrix4();
  const matrix = ({ primitive, position: point, yaw }) => {
    position.fromArray(point);
    rotation.setFromAxisAngle(up, yaw);
    return transform.compose(position, rotation, unit).multiply(primitive.local);
  };
  try {
    for (const low of [false, true]) {
      const placements = plan.map(([part, point, yaw], index) => [
        low ? `${part}_${specs[index].suffix}` : part,
        point,
        yaw,
      ]);
      const primitives = Object.fromEntries(
        [...new Set(placements.map(([part]) => part))].map((part) => {
          const source = kitScene.getObjectByName(part);
          if (!source) throw new Error(`kit has no part ${part}`);
          source.updateWorldMatrix(true, true);
          const inverse = source.matrixWorld.clone().invert();
          const meshes = [];
          source.traverse((mesh) => {
            if (!mesh.isMesh) return;
            if (Array.isArray(mesh.material))
              throw new Error(`${part} requires single-material primitives`);
            meshes.push({
              geometry: mesh.geometry,
              material: mesh.material.name,
              local: inverse.clone().multiply(mesh.matrixWorld),
              triangles:
                (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3,
            });
          });
          return [part, meshes];
        }),
      );
      const level = new THREE.Group();
      group.addLevel(level, low ? specs[0].distance : 0, 0.05);
      for (const batch of towerBatches(placements, primitives)) {
        const material = materials[batch.material];
        if (!material) throw new Error(`Missing tower material ${batch.material}`);
        let mesh;
        if (batch.mode === 'instance') {
          mesh = new THREE.InstancedMesh(
            batch.items[0].primitive.geometry,
            material,
            batch.items.length,
          );
          batch.items.forEach((item, index) => mesh.setMatrixAt(index, matrix(item)));
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingBox();
          mesh.computeBoundingSphere();
        } else {
          const geometries = batch.items.map((item) =>
            item.primitive.geometry.clone().applyMatrix4(matrix(item)),
          );
          let merged;
          try {
            merged = mergeGeometries(geometries, false);
          } finally {
            for (const geometry of geometries) geometry.dispose();
          }
          if (!merged) throw new Error('Tower primitive attributes cannot be merged');
          mesh = new THREE.Mesh(merged, material);
          mesh.userData.towerOwnedGeometry = true;
        }
        level.add(mesh);
      }
      level.userData.towerStats = towerRenderStats(level);
    }
    group.autoUpdate = lod === 'auto';
    group.levels.forEach(({ object }, index) => {
      object.visible = index === (lod === 'far' ? 1 : 0);
    });
    group.updateMatrixWorld(true);
    const bounds = new THREE.Box3()
      .setFromObject(group.levels[0].object)
      .applyMatrix4(group.matrixWorld.clone().invert());
    const worldBounds = new THREE.Box3();
    const eye = new THREE.Vector3();
    group.update = (camera) => {
      eye.setFromMatrixPosition(camera.matrixWorld);
      worldBounds.copy(bounds).applyMatrix4(group.matrixWorld);
      const threshold = specs[0].distance * (group.levels[1].object.visible ? 0.95 : 1);
      const far = worldBounds.distanceToPoint(eye) / camera.zoom >= threshold;
      group.levels[0].object.visible = !far;
      group.levels[1].object.visible = far;
    };
    group.getCurrentLevel = () => (group.levels[1].object.visible ? 1 : 0);
    return group;
  } catch (error) {
    disposeTower(group);
    throw error;
  }
}
