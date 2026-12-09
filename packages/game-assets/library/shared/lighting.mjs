import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createContactShadow, createContactShadowMaterial } from '../../runtime/contact-shadow.mjs';
import { createDepthContact } from '../../runtime/depth-contact.mjs';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createActorLook } from '../../runtime/actor-look.mjs';
import { legendTextures } from '../../runtime/keyboard-legends.mjs';
import {
  applyLandmarkFogReach,
  applyLandmarkGlow,
  kitGlowBoost,
} from '../../runtime/landmark-look.mjs';
import { applyBenchLighting, REFERENCE_MATERIALS } from '../../runtime/lighting-bench.mjs';
import { applyLighting, createBloomPass, lightingFor } from '../../runtime/lighting.mjs';
import { paletteRows } from '../../runtime/shop-look.mjs';
import { createStreetLampLook } from '../../runtime/signal-look.mjs';
import { kitFacadeTexture } from '../../runtime/facade-look.mjs';
import { kitLightmap, shopMaterials } from '../../runtime/three-shop.mjs';
import {
  PRESET_LABELS,
  benchSearch,
  benchState,
  createFrameMeasurement,
  lightingChoices,
} from './lighting-data.mjs';
import { element, loadShell, mountPageHead, readJson } from './shell.mjs';
import { fitRenderer } from './studio.mjs';

const ROOT = new URL('../../', import.meta.url);
const byId = (id) => document.getElementById(id);

async function main() {
  const shell = await loadShell();
  mountPageHead(shell, 'lighting');
  const [config, recipe, keyboards] = await Promise.all([
    readJson(new URL('assets.config.json', ROOT)),
    readJson(new URL('recipes/tim-neon.json', ROOT)),
    readJson(new URL('keyboards.json', ROOT)),
  ]);
  const choices = lightingChoices(config, shell.text);
  let state = benchState(location.search, choices);
  const canvas = byId('gl');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    throw new Error('WebGL 2 chưa sẵn sàng. Bật tăng tốc đồ hoạ rồi tải lại trang.');
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.02, 1000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = createBloomPass(THREE, UnrealBloomPass, 'studio');
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const lighting = applyLighting(THREE, {
    scene,
    renderer,
    bloomPass: bloom,
    preset: 'studio',
    RoomEnvironment,
  });
  const loader = new GLTFLoader();
  const loaded = new Map();
  function load(file) {
    if (!loaded.has(file)) {
      const request = loader.loadAsync(new URL(`exported/${file}`, ROOT).href).catch((error) => {
        loaded.delete(file);
        throw error;
      });
      loaded.set(file, request);
    }
    return loaded.get(file);
  }
  const [probes, actor, shadowKit] = await Promise.all([
    load(config.kits.find(({ slots }) => slots.probe_gray && slots.probe_chrome).file),
    load(config.character.file),
    load(config.kits.find(({ slots }) => slots.contact_shadow).file),
  ]);
  const referenceMaterials = Object.fromEntries(
    Object.entries(REFERENCE_MATERIALS).map(([name, values]) => [
      name,
      new THREE.MeshStandardMaterial(values),
    ]),
  );
  const content = new THREE.Group();
  scene.add(content);
  const reference = new THREE.Group();
  content.add(reference);
  function referencePart(name) {
    const part = probes.scene.getObjectByName(name).clone(true);
    part.traverse((node) => {
      if (node.isMesh) node.material = referenceMaterials[name];
    });
    return part;
  }
  const gray = referencePart('probe_gray_a');
  const chrome = referencePart('probe_chrome_a');
  const ground = referencePart('probe_ground_a');
  ground.position.y = -0.11;
  scene.add(ground);
  const actorLook = createActorLook(THREE);
  const figure = clone(actor.scene);
  actorLook.dress(figure);
  for (const name of ['crate', 'cup']) {
    const object = figure.getObjectByName(name);
    if (object) object.visible = false;
  }
  const referenceMixer = new THREE.AnimationMixer(figure);
  const idle = actor.animations.find(({ name }) => name === 'idle');
  if (idle) referenceMixer.clipAction(idle).play();
  reference.add(gray, chrome, figure);
  const legends = legendTextures(THREE, keyboards, recipe);
  const rows = paletteRows(config.palette);
  let model = null;
  let modelMaterials = null;
  let shadowMaterial = null;
  let modelMixer = null;
  let lampLook = null;
  let extent = 3;
  let generation = 0;
  let contact = ['disc', 'depth'].includes(new URLSearchParams(location.search).get('contact'))
    ? new URLSearchParams(location.search).get('contact')
    : 'none';
  if (contact !== 'none') state.shadows = false;
  let contactPass = null;
  let contactDisc = null;

  function remember() {
    const query = new URLSearchParams(benchSearch(state));
    if (measuring) query.set('measure', '1');
    if (contact !== 'none') query.set('contact', contact);
    history.replaceState(null, '', `${location.pathname}?${query}`);
  }

  function frame() {
    const bounds = new THREE.Box3().setFromObject(content);
    const size = bounds.getSize(new THREE.Vector3());
    const centre = bounds.getCenter(new THREE.Vector3());
    const distance = Math.max(size.x, size.y, size.z, 2) * 1.8;
    const directions = { iso: [0.85, 0.6, 1], front: [0, 0.15, 1], side: [1, 0.15, 0] };
    camera.position
      .copy(centre)
      .add(new THREE.Vector3(...directions[state.view]).normalize().multiplyScalar(distance));
    controls.target.copy(centre);
    camera.far = Math.max(100, distance * 8);
    camera.updateProjectionMatrix();
    controls.update();
  }

  function applyState() {
    resetFrameMetrics();
    const hasDirectLight = applyBenchLighting(THREE, lighting, renderer, bloom, state, extent);
    scene.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = state.shadows && node !== ground && !node.material.transparent;
      node.receiveShadow = true;
    });
    ground.traverse((node) => {
      node.castShadow = false;
    });
    byId('shadows').disabled = !hasDirectLight;
    byId('fog').disabled = lightingFor(state.preset).fog === null;
    byId('review').hidden = !state.criteria;
    byId('light-note').textContent = hasDirectLight
      ? 'Bóng thử dùng một đèn của preset trong phòng này. Kỹ thuật cho game được chốt ở #234.'
      : 'Preset dành cho cảnh đã nướng ánh sáng, có môi trường và đèn trực tiếp tắt.';
    for (const key of ['shadows', 'bloom', 'fog', 'criteria']) byId(key).checked = state[key];
    byId('asset').value = state.asset;
    byId('preset').value = state.preset;
    const fields = Object.entries(lightingFor(state.preset)).flatMap(([key, value]) => [
      element('dt', {}, key),
      element('dd', {}, typeof value === 'object' ? JSON.stringify(value) : String(value)),
    ]);
    byId('parameters').replaceChildren(...fields);
    for (const button of document.querySelectorAll('[data-view]')) {
      button.setAttribute('aria-pressed', String(button.dataset.view === state.view));
    }
    remember();
  }

  function releaseContact() {
    contactPass?.dispose();
    contactPass = null;
    if (contactDisc) {
      contactDisc.removeFromParent();
      contactDisc.geometry.dispose();
      contactDisc.material.dispose();
      contactDisc = null;
    }
  }

  function updateContact() {
    releaseContact();
    byId('contact-technique').value = contact;
    if (!model) return;
    const choice = choices.find(({ id }) => id === state.asset);
    if (choice.kind === 'scene' || choice.part === 'contact_shadow_a') {
      contact = 'none';
      byId('contact-technique').value = contact;
      byId('contact-technique').disabled = true;
      byId('contact-note').hidden = false;
      return;
    }
    byId('contact-technique').disabled = false;
    byId('contact-note').hidden = true;
    if (contact === 'none') return;
    if (contact === 'depth') {
      contactPass = createDepthContact(THREE, {
        scene,
        caster: model,
        kit: shadowKit.scene,
        renderer,
      });
      scene.add(contactPass.shadow);
    } else {
      model.updateWorldMatrix(true, true);
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      contactDisc = createContactShadow(THREE, shadowKit.scene, {
        width: Math.max(size.x, 0.1) * 1.4,
        depth: Math.max(size.z, 0.1) * 1.4,
      });
      contactDisc.position.x = center.x;
      contactDisc.position.z = center.z;
      scene.add(contactDisc);
    }
  }

  function releaseModel() {
    releaseContact();
    model?.removeFromParent();
    modelMixer?.stopAllAction();
    modelMixer = null;
    lampLook?.dispose();
    lampLook = null;
    if (modelMaterials) {
      modelMaterials.surface.map?.dispose();
      modelMaterials.surface.emissiveMap?.dispose();
      for (const material of Object.values(modelMaterials)) {
        material.dispose();
      }
    }
    modelMaterials = null;
    shadowMaterial?.dispose();
    shadowMaterial = null;
    model = null;
  }

  async function chooseAsset() {
    const request = ++generation;
    releaseModel();
    document.body.dataset.ready = 'loading';
    byId('status').hidden = false;
    byId('status').textContent = 'Đang nạp thành phần…';
    byId('retry').hidden = true;
    const choice = choices.find(({ id }) => id === state.asset);
    try {
      const gltf = await load(choice.file);
      if (request !== generation) return;
      const source = choice.part ? gltf.scene.getObjectByName(choice.part) : gltf.scene;
      if (!source) throw new Error(`Thiếu ${choice.part} trong tệp đã đăng ký.`);
      model = clone(source);
      referenceMaterials.probe_ground_a.color.set(
        choice.part === 'contact_shadow_a' ? '#a0a0a0' : 0x404040,
      );
      if (choice.part === 'contact_shadow_a') {
        shadowMaterial = createContactShadowMaterial(THREE);
        model.traverse((node) => {
          if (node.isMesh) node.material = shadowMaterial;
        });
      } else if (choice.kind === 'character') {
        actorLook.dress(model);
        modelMixer = new THREE.AnimationMixer(model);
        const clip = gltf.animations.find(({ name }) => name === 'idle');
        if (clip) modelMixer.clipAction(clip).play();
      } else if (choice.kind !== 'scene' && choice.file !== 'credit-coin.glb') {
        modelMaterials = shopMaterials(THREE, recipe, rows, {
          glowBoost: kitGlowBoost(choice.file),
          lightmap: kitLightmap(gltf.scene),
          facade: kitFacadeTexture(gltf.scene),
          legends,
        });
        if (/^(tower_|crescent_|bundled_)/.test(choice.part ?? ''))
          applyLandmarkGlow(modelMaterials.glow, rows);
        if (/^(crescent_|bundled_)/.test(choice.part ?? '')) {
          applyLandmarkFogReach(modelMaterials.glow);
          applyLandmarkFogReach(modelMaterials.decal, 'facadeLit');
        }
        model.traverse((node) => {
          if (!node.isMesh) return;
          node.material =
            referenceMaterials[choice.part] ?? modelMaterials[node.material.name] ?? node.material;
        });
        lampLook = createStreetLampLook(THREE, model);
      }
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const centre = bounds.getCenter(new THREE.Vector3());
      model.position.sub(new THREE.Vector3(centre.x, bounds.min.y, centre.z));
      content.add(model);
      gray.position.set(-size.x / 2 - 1.25, 0, 0);
      chrome.position.set(-size.x / 2 - 2.25, 0, 0);
      figure.position.set(size.x / 2 + 1.1, 0, 0);
      extent = Math.max(size.x + 6, size.z + 4, size.y, 3);
      ground.scale.set(Math.max(size.x + 7, 12) / 12, 1, Math.max(size.z + 6, 12) / 12);
      updateContact();
      applyState();
      frame();
      byId('status').hidden = true;
      byId('bench').hidden = false;
      resize();
      document.body.dataset.ready = 'true';
    } catch (error) {
      if (request !== generation) return;
      releaseModel();
      byId('status').textContent = `Không nạp được thành phần. ${error.message}`;
      byId('retry').hidden = false;
      document.body.dataset.ready = 'failed';
    }
  }

  byId('asset').replaceChildren(
    ...choices.map(({ id, label }) => element('option', { value: id }, label)),
  );
  byId('preset').replaceChildren(
    ...Object.entries(PRESET_LABELS).map(([id, label]) => element('option', { value: id }, label)),
  );
  byId('asset').addEventListener('change', () => {
    state.asset = byId('asset').value;
    remember();
    void chooseAsset();
  });
  byId('contact-technique').addEventListener('change', () => {
    contact = byId('contact-technique').value;
    if (contact !== 'none') state.shadows = false;
    updateContact();
    applyState();
  });
  byId('preset').addEventListener('change', () => {
    state.preset = byId('preset').value;
    applyState();
  });
  for (const key of ['shadows', 'bloom', 'fog', 'criteria']) {
    byId(key).addEventListener('change', () => {
      state[key] = byId(key).checked;
      if (key === 'shadows' && state.shadows) {
        contact = 'none';
        updateContact();
      }
      applyState();
    });
  }
  byId('views').addEventListener('click', (event) => {
    const button = event.target.closest('[data-view]');
    if (!button) return;
    state.view = button.dataset.view;
    frame();
    applyState();
  });
  byId('retry').addEventListener('click', () => {
    void chooseAsset();
  });
  window.addEventListener('popstate', () => {
    state = benchState(location.search, choices);
    const requestedContact = new URLSearchParams(location.search).get('contact');
    contact = ['disc', 'depth'].includes(requestedContact) ? requestedContact : 'none';
    if (contact !== 'none') state.shadows = false;
    void chooseAsset();
  });
  function resize() {
    if (!byId('view').clientWidth || !byId('view').clientHeight) return;
    fitRenderer(renderer, camera, byId('view'));
    composer.setSize(byId('view').clientWidth, byId('view').clientHeight);
  }
  new ResizeObserver(resize).observe(byId('view'));
  const clock = new THREE.Clock();
  const frameMetrics = byId('frame-metrics');
  const measuring = new URLSearchParams(location.search).get('measure') === '1';
  frameMetrics.hidden = !measuring;
  const measurement = createFrameMeasurement();
  function resetFrameMetrics() {
    if (!measuring) return;
    measurement.reset();
    frameMetrics.textContent = 'Đang đo FPS trong 30 giây…';
  }
  document.addEventListener('visibilitychange', resetFrameMetrics);
  renderer.setAnimationLoop(() => {
    if (!byId('view').clientWidth || !byId('view').clientHeight) return;
    if (measuring && !document.hidden && document.body.dataset.ready === 'true') {
      const result = measurement.sample(performance.now());
      if (result) {
        frameMetrics.textContent = `FPS ${Math.round(result.fps)} · trung vị ${result.median.toFixed(1)} ms · p95 ${result.p95.toFixed(1)} ms · ${result.frames} khung / ${(result.duration / 1000).toFixed(1)} giây`;
      }
    }
    const delta = Math.min(clock.getDelta(), 0.1);
    referenceMixer.update(delta);
    modelMixer?.update(delta);
    controls.update();
    contactPass?.update();
    composer.render();
  });
  await chooseAsset();
}

main().catch((error) => {
  byId('status').hidden = false;
  byId('status').textContent = `Không mở được phòng thử. ${error.message}`;
  document.body.dataset.ready = 'failed';
});
