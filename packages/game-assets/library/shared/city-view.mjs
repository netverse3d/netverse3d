import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { aimCamera, fitRenderer, studioLights } from './studio.mjs';

const EYE_HEIGHT = 1.65;

export function createCityView(canvas, host, { onLockError = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 2000);
  const orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true;
  orbit.maxPolarAngle = Math.PI * 0.49;
  const walking = new PointerLockControls(camera, canvas);
  let calls = 0,
    triangles = 0;
  const lighting = studioLights(THREE, scene, renderer);
  const events = new AbortController();
  const keys = new Set();
  let mode = 'top',
    current = null,
    active = false,
    disposed = false;
  let viewBox = null;
  canvas.addEventListener(
    'click',
    () => {
      if (!active || mode !== 'walk') return;
      canvas.focus();
      const request = canvas.requestPointerLock();
      request?.catch(onLockError);
    },
    { signal: events.signal },
  );
  document.addEventListener('pointerlockerror', onLockError, { signal: events.signal });
  window.addEventListener(
    'keydown',
    (event) => {
      if (!active || mode !== 'walk' || (document.activeElement !== canvas && !walking.isLocked))
        return;
      if (
        ![
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ArrowUp',
          'ArrowLeft',
          'ArrowDown',
          'ArrowRight',
        ].includes(event.code)
      )
        return;
      event.preventDefault();
      keys.add(event.code);
    },
    { signal: events.signal },
  );
  window.addEventListener('keyup', (event) => keys.delete(event.code), { signal: events.signal });
  window.addEventListener('blur', () => keys.clear(), { signal: events.signal });
  walking.addEventListener('unlock', () => keys.clear());

  function setView(next) {
    mode = next;
    canvas.dataset.view = mode;
    keys.clear();
    if (walking.isLocked) walking.unlock();
    orbit.enabled = mode === 'top';
    if (!current) return;
    if (mode === 'top') {
      const size = viewBox.getSize(new THREE.Vector3());
      const centre = viewBox.getCenter(new THREE.Vector3());
      const distance = Math.max(size.x / camera.aspect, size.y, size.z, 4) * 1.6;
      camera.far = Math.max(2000, distance * 4);
      camera.updateProjectionMatrix();
      orbit.minDistance = 1;
      orbit.maxDistance = distance * 3;
      aimCamera(camera, orbit, {
        eye: [centre.x + distance * 0.12, centre.y + distance, centre.z + distance * 0.28],
        target: centre.toArray(),
      });
    } else {
      const district = current.map.districts[0];
      const road = district.roads[0];
      const bounds = current.handle.bounds;
      const from = road
        ? road.from.map((value, axis) => (value + district.origin[axis]) * current.map.grid)
        : [(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2];
      camera.position.set(from[0], EYE_HEIGHT, from[1]);
      const to = road
        ? road.to.map((value, axis) => (value + district.origin[axis]) * current.map.grid)
        : [from[0], from[1] - current.map.grid];
      camera.lookAt(to[0], EYE_HEIGHT, to[1]);
      canvas.focus({ preventScroll: true });
    }
  }

  const resize = () => {
    if (disposed || !host.clientWidth || !host.clientHeight) return;
    fitRenderer(renderer, camera, host);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const delta = Math.min(clock.getDelta(), 0.1);
    if (!active || !host.clientWidth || !host.clientHeight) return;
    if (mode === 'walk') {
      const forward =
        Number(keys.has('KeyW') || keys.has('ArrowUp')) -
        Number(keys.has('KeyS') || keys.has('ArrowDown'));
      const right =
        Number(keys.has('KeyD') || keys.has('ArrowRight')) -
        Number(keys.has('KeyA') || keys.has('ArrowLeft'));
      const length = Math.hypot(forward, right) || 1;
      const travel = (current.map.grid * delta) / length;
      walking.moveForward(forward * travel);
      walking.moveRight(right * travel);
      const bounds = current.handle.bounds;
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, bounds.minX, bounds.maxX);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, bounds.minZ, bounds.maxZ);
      camera.position.y = EYE_HEIGHT;
    } else orbit.update();
    renderer.render(scene, camera);
    calls = renderer.info.render.calls;
    triangles = renderer.info.render.triangles;
  });
  return {
    show(result, view) {
      current = result;
      scene.add(result.handle.group);
      const bounds = result.handle.bounds;
      viewBox = new THREE.Box3().setFromObject(result.handle.group);
      viewBox.expandByPoint(new THREE.Vector3(bounds.minX, 0, bounds.minZ));
      viewBox.expandByPoint(new THREE.Vector3(bounds.maxX, 0, bounds.maxZ));
      active = true;
      resize();
      setView(view);
    },
    setView,
    clear() {
      active = false;
      current = null;
      keys.clear();
      if (walking.isLocked) walking.unlock();
    },
    metrics() {
      return {
        calls,
        triangles,
        view: mode,
        camera: camera.position.toArray(),
        target: orbit.target.toArray(),
        aspect: camera.aspect,
        active,
      };
    },
    dispose() {
      if (disposed) return;
      this.clear();
      disposed = true;
      renderer.setAnimationLoop(null);
      observer.disconnect();
      events.abort();
      walking.dispose();
      orbit.dispose();
      lighting.dispose();
      renderer.dispose();
    },
  };
}
