import * as THREE from 'three';

export type AvatarShot = 'full-body' | 'portrait' | 'turntable';

export interface ShotPreset {
  readonly yaw: number;
  readonly pitch: number;
  readonly aspect: number;
  readonly occupancy: number;
  readonly headroom: number;
  readonly band: readonly [number, number];
  readonly spin: boolean;
}

export const AVATAR_SHOTS: Readonly<Record<AvatarShot, ShotPreset>> = {
  'full-body': {
    yaw: 0,
    pitch: 4,
    aspect: 3 / 4,
    occupancy: 0.82,
    headroom: 0.09,
    band: [0, 1],
    spin: false,
  },
  portrait: {
    yaw: 6,
    pitch: 3,
    aspect: 1,
    occupancy: 0.8,
    headroom: 0.1,
    band: [0.5, 1],
    spin: false,
  },
  turntable: {
    yaw: 0,
    pitch: 6,
    aspect: 3 / 4,
    occupancy: 0.74,
    headroom: 0.08,
    band: [0, 1],
    spin: true,
  },
};

function shotRegion(bounds: THREE.Box3, preset: ShotPreset): THREE.Box3 {
  const height = bounds.max.y - bounds.min.y;
  const region = new THREE.Box3(
    new THREE.Vector3(bounds.min.x, bounds.min.y + height * preset.band[0], bounds.min.z),
    new THREE.Vector3(bounds.max.x, bounds.min.y + height * preset.band[1], bounds.max.z),
  );
  if (!preset.spin) return region;
  const axis = bounds.getCenter(new THREE.Vector3());
  const reach = Math.max(
    ...[bounds.min.x, bounds.max.x].flatMap((x) =>
      [bounds.min.z, bounds.max.z].map((z) => Math.hypot(x - axis.x, z - axis.z)),
    ),
  );
  region.min.x = axis.x - reach;
  region.max.x = axis.x + reach;
  region.min.z = axis.z - reach;
  region.max.z = axis.z + reach;
  return region;
}

export function frameAvatar(
  bounds: THREE.Box3,
  preset: ShotPreset,
  camera = new THREE.OrthographicCamera(),
): THREE.OrthographicCamera {
  if (bounds.isEmpty()) throw new RangeError('avatar bounds are empty');
  const region = shotRegion(bounds, preset);
  const target = region.getCenter(new THREE.Vector3());
  const size = region.getSize(new THREE.Vector3());
  const distance = Math.max(size.length() * 2, 1);
  camera.position
    .setFromSphericalCoords(
      distance,
      THREE.MathUtils.degToRad(90 - preset.pitch),
      THREE.MathUtils.degToRad(preset.yaw),
    )
    .add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld(true);
  const projected = new THREE.Box3();
  for (const x of [region.min.x, region.max.x])
    for (const y of [region.min.y, region.max.y])
      for (const z of [region.min.z, region.max.z])
        projected.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse));
  const contentHeight = projected.max.y - projected.min.y;
  const contentWidth = projected.max.x - projected.min.x;
  const viewHeight = Math.max(contentHeight, contentWidth / preset.aspect) / preset.occupancy;
  const middle = (projected.min.x + projected.max.x) / 2;
  camera.top = projected.max.y + viewHeight * preset.headroom;
  camera.bottom = camera.top - viewHeight;
  camera.left = middle - (viewHeight * preset.aspect) / 2;
  camera.right = middle + (viewHeight * preset.aspect) / 2;
  camera.zoom = 1;
  camera.near = 0.01;
  camera.far = distance * 2 + size.length();
  camera.updateProjectionMatrix();
  return camera;
}
