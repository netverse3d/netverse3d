import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createActorLook } from '../../runtime/actor-look.mjs';
import { AVATAR_SHOTS, frameAvatar, matteFromBackdrops } from '../../runtime/avatar-studio.mjs';
import { applyLighting, lightingFor } from '../../runtime/lighting.mjs';

const HIDDEN_PROPS = ['crate', 'cup'];
const HEADSET_NODE = 'headset';
const GLASSES_NODE = 'glasses';
const HOODIE_MATERIALS = ['hoodie', 'rib', 'cord'];
const HAIR_NODE = 'hair';
const POSE_CLIP = 'idle';
const BACKDROP_EDGE = '#120d22';
const BACKDROP_MID = '#1a1530';

async function fetchJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

function recolorSources(root, names, hex) {
  root.traverse((node) => {
    if (!node.isMesh) return;
    const swap = (material) => {
      if (!names.includes(material.name)) return material;
      const copy = material.clone();
      copy.color = new THREE.Color(hex);
      return copy;
    };
    node.material = Array.isArray(node.material) ? node.material.map(swap) : swap(node.material);
  });
}

const SHADE_FLOOR = 0.35;
const SHADE_CEILING = 1.9;

function luminance(red, green, blue) {
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function recolorHair(root, hex) {
  const target = new THREE.Color(hex);
  root.getObjectByName(HAIR_NODE)?.traverse((node) => {
    const source = node.isMesh ? node.geometry.getAttribute('color') : null;
    if (!source) return;
    const geometry = node.geometry.clone();
    const colors = geometry.getAttribute('color');
    let total = 0;
    for (let index = 0; index < colors.count; index += 1) {
      total += luminance(colors.getX(index), colors.getY(index), colors.getZ(index));
    }
    const mean = total / colors.count || 1;
    for (let index = 0; index < colors.count; index += 1) {
      const shade = Math.min(
        SHADE_CEILING,
        Math.max(
          SHADE_FLOOR,
          luminance(colors.getX(index), colors.getY(index), colors.getZ(index)) / mean,
        ),
      );
      colors.setXYZ(
        index,
        Math.min(1, target.r * shade),
        Math.min(1, target.g * shade),
        Math.min(1, target.b * shade),
      );
    }
    colors.needsUpdate = true;
    node.geometry = geometry;
  });
}

function backdropCanvas(size, hex) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const glow = context.createRadialGradient(
    size / 2,
    size * 0.42,
    size * 0.05,
    size / 2,
    size / 2,
    size * 0.72,
  );
  glow.addColorStop(0, hex);
  glow.addColorStop(
    0.55,
    `#${new THREE.Color(BACKDROP_MID).lerp(new THREE.Color(hex), 0.45).getHexString()}`,
  );
  glow.addColorStop(1, BACKDROP_EDGE);
  context.fillStyle = glow;
  context.fillRect(0, 0, size, size);
  return canvas;
}

function scaled(source, size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, size, size);
  return canvas.toDataURL('image/webp', 0.92);
}

async function render() {
  const config = await fetchJson('/assets.config.json');
  const plan = await fetchJson('/avatar-presets.json');
  const size = plan.size;
  const canvas = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  const scene = new THREE.Scene();
  const lighting = applyLighting(THREE, {
    scene,
    renderer,
    preset: lightingFor('character-studio'),
    RoomEnvironment,
  });
  const gltf = await new GLTFLoader().loadAsync(`/exported/${config.character.file}`);
  const frame = document.createElement('canvas');
  frame.width = size;
  frame.height = size;
  const context = frame.getContext('2d', { willReadFrequently: true });
  const take = (camera, backdrop) => {
    lighting.update({ background: backdrop });
    renderer.render(scene, camera);
    context.clearRect(0, 0, size, size);
    context.drawImage(canvas, 0, 0);
    return context.getImageData(0, 0, size, size).data;
  };
  const results = [];
  for (const preset of plan.presets) {
    const root = clone(gltf.scene);
    recolorSources(root, HOODIE_MATERIALS, plan.colors.hoodie[preset.hoodie]);
    const look = createActorLook(THREE);
    look.dress(root);
    recolorHair(root, plan.colors.hair[preset.hair]);
    for (const name of HIDDEN_PROPS) {
      const prop = root.getObjectByName(name);
      if (prop) prop.visible = false;
    }
    const headset = root.getObjectByName(HEADSET_NODE);
    if (headset) headset.visible = preset.headset;
    const glasses = root.getObjectByName(GLASSES_NODE);
    if (glasses) glasses.visible = preset.glasses;
    look.showFace(root, preset.face, false);
    const mixer = new THREE.AnimationMixer(root);
    const idle = gltf.animations.find((clip) => clip.name === POSE_CLIP);
    if (idle) mixer.clipAction(idle).play();
    mixer.update(0);
    scene.add(root);
    root.updateMatrixWorld(true);
    const camera = frameAvatar(THREE, new THREE.Box3().setFromObject(root), AVATAR_SHOTS.portrait);
    const dark = take(camera, '#000000');
    const light = take(camera, '#ffffff');
    scene.remove(root);
    const figure = document.createElement('canvas');
    figure.width = size;
    figure.height = size;
    figure
      .getContext('2d')
      .putImageData(new ImageData(matteFromBackdrops(dark, light), size), 0, 0);
    const composed = backdropCanvas(size, plan.colors.backdrop[preset.backdrop]);
    composed.getContext('2d').drawImage(figure, 0, 0);
    results.push({
      id: preset.id,
      images: Object.fromEntries(plan.outputs.map((output) => [output, scaled(composed, output)])),
    });
  }
  lighting.dispose();
  renderer.dispose();
  return results;
}

render().then(
  (results) => {
    window.__avatarPresets = JSON.stringify({ results });
  },
  (error) => {
    window.__avatarPresets = JSON.stringify({ error: String(error?.stack ?? error) });
  },
);
