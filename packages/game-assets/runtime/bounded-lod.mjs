export function boundedLod(THREE) {
  const lod = new THREE.LOD();
  const localBox = new THREE.Box3();
  const worldBox = new THREE.Box3();
  const eye = new THREE.Vector3();
  const inverse = new THREE.Matrix4();
  let measured = false;

  const measure = () => {
    lod.updateWorldMatrix(true, true);
    const nearest = lod.levels[0].object;
    const visible = nearest.visible;
    nearest.visible = true;
    localBox.setFromObject(nearest).applyMatrix4(inverse.copy(lod.matrixWorld).invert());
    nearest.visible = visible;
    measured = true;
  };

  lod.update = (camera) => {
    const levels = lod.levels;
    if (levels.length < 2) return;
    if (!measured) measure();
    eye.setFromMatrixPosition(camera.matrixWorld);
    const distance =
      worldBox.copy(localBox).applyMatrix4(lod.matrixWorld).distanceToPoint(eye) / camera.zoom;
    levels[0].object.visible = true;
    let index = 1;
    for (; index < levels.length; index += 1) {
      const level = levels[index];
      const threshold = level.object.visible
        ? level.distance * (1 - level.hysteresis)
        : level.distance;
      if (distance < threshold) break;
      levels[index - 1].object.visible = false;
      level.object.visible = true;
    }
    lod._currentLevel = index - 1;
    for (; index < levels.length; index += 1) levels[index].object.visible = false;
  };

  return lod;
}
