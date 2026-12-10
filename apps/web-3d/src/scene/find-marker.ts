import type * as Three from 'three';

export interface ProjectedPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export function screenBearing(point: ProjectedPoint): number | null {
  const behind = point.z > 1;
  const inside = !behind && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1;
  if (inside) return null;
  const x = behind ? -point.x : point.x;
  const y = behind ? -point.y : point.y;
  const degrees = (Math.atan2(y, x) * 180) / Math.PI;
  return Math.round((450 - degrees) % 360);
}

export interface FindMarker {
  readonly root: Three.Object3D;
  show(x: number, z: number): void;
  hide(): void;
  dispose(): void;
}

const MARKER_COLOR = '#3ee7ff';
const RING_RADIUS = 0.45;
const BEAM_HEIGHT = 2.6;

export function createFindMarker(three: typeof Three): FindMarker {
  const root = new three.Group();
  root.name = 'find-marker';
  root.visible = false;
  const glow = (opacity: number) =>
    new three.MeshBasicMaterial({
      color: MARKER_COLOR,
      transparent: true,
      opacity,
      depthWrite: false,
      side: three.DoubleSide,
      blending: three.AdditiveBlending,
    });
  const ringGeometry = new three.RingGeometry(RING_RADIUS * 0.8, RING_RADIUS, 48);
  ringGeometry.rotateX(-Math.PI / 2);
  const ring = new three.Mesh(ringGeometry, glow(0.9));
  ring.position.y = 0.02;
  const beamGeometry = new three.CylinderGeometry(0.06, 0.06, BEAM_HEIGHT, 16, 1, true);
  const beam = new three.Mesh(beamGeometry, glow(0.35));
  beam.position.y = 2 + BEAM_HEIGHT / 2;
  root.add(ring, beam);
  return {
    root,
    show(x, z) {
      root.position.set(x, 0, z);
      root.visible = true;
    },
    hide() {
      root.visible = false;
    },
    dispose() {
      root.removeFromParent();
      for (const mesh of [ring, beam]) {
        mesh.geometry.dispose();
        (mesh.material as Three.Material).dispose();
      }
    },
  };
}
