import { kitByName, modelUrl } from '@netverse/game-assets/runtime/model-source.mjs';
import { createContactShadow } from '@netverse/game-assets/runtime/contact-shadow.mjs';
import {
  createFrameMeasurement,
  type FrameMeasurement,
} from '@netverse/game-assets/runtime/frame-measurement.mjs';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  applyLighting,
  createBloomPass,
  lightingFor,
  type LightingHandle,
} from '@netverse/game-assets/runtime/lighting.mjs';
import {
  doorwayCell,
  kitAnchors,
  paletteRows,
  roomPlan,
  shopPlan,
  type KitAnchors,
  type PaletteConfig,
  type ShopRecipe,
} from '@netverse/game-assets/runtime/shop-look.mjs';
import {
  buildSigns,
  disposeSigns,
  type SignGroup,
} from '@netverse/game-assets/runtime/shop-sign.mjs';
import { slideBack } from '@netverse/game-assets/runtime/seat-motion.mjs';
import {
  buildShop,
  kitLightmap,
  placeInstance,
  shopMaterials,
  type ShopMaterials,
} from '@netverse/game-assets/runtime/three-shop.mjs';
import { collisionBoxes } from '@netverse/game-shared/collision';
import type { FloorBox, PlayerState } from '@netverse/game-shared/movement';
import { createControls } from '../game/controls.ts';
import { setActiveMonitorScreens } from './monitor-displays.ts';
import { createSeatDrive, type SeatDrive } from '../game/seat-drive.ts';
import { floorDistance, nearbyActionOf, nearestAction } from '../game/interactions.ts';
import { PERSON_REACH, distancesFrom, personActions } from '../game/people.ts';
import { seatActions, shopSeats, type Seat } from '../game/seats.ts';
import { CELL_SIZE, shopOpenFloor, shopPerimeter } from '../game/shop-bounds.ts';
import { createWalk } from '../game/walk.ts';
import type { NearbyAction, QualityLevel, SceneState, SceneStats } from '../state/shop-slice.ts';
import type { AvatarStill } from '../types/player.ts';
import {
  AVATAR_SHOTS,
  frameAvatar,
  matteFromBackdrops,
  type ShotPreset,
} from '@netverse/game-assets/runtime/avatar-studio.mjs';
import {
  FAR_FIELD_OF_VIEW,
  CORNER_VIEW_TURN,
  DEFAULT_ORBIT,
  WALL_CUT_PLANES,
  cameraPose,
  clearEye,
  cutaways,
  eyeDistance,
  fieldOfView,
  turnOrbit,
  wallIsCut,
  type WallSide,
  zoomOrbit,
} from './follow-camera.ts';
import { QUALITY_PRESETS, pixelRatioFor } from './quality.ts';
import { createPlayer, type Player, type Spawn } from './player.ts';
import { createRoster, type Placement } from './roster.ts';
import { firstBlocker, pickUpright, type BlockerHit } from './upright-pick.ts';
import { createFindMarker, screenBearing } from './find-marker.ts';

export interface ShopAssets {
  config: {
    palette: PaletteConfig;
    kits: { file: string }[];
    character: { file: string; lodFile: string };
  };
  ids: string[];
  recipes: Record<string, ShopRecipe>;
  station: GLTF;
  room: GLTF;
  signs: GLTF;
  player: GLTF;
  contactShadow: GLTF;
  anchors: KitAnchors;
  rows: string[];
}

export interface ShopScene {
  setRecipe(id: string): void;
  setQuality(level: QualityLevel): void;
  setContactShadows(enabled: boolean): void;
  lightingPresetId(): string;
  rendererName(): string;
  simulateContextLoss(): boolean;
  seats(): readonly Seat[];
  entrance(): Spawn;
  setOthers(people: readonly OtherPlayer[]): void;
  setFinding(playerId: string | null): void;
  pickPlayer(clientX: number, clientY: number): string | null;
  portrait(playerId: string, still: AvatarStill): string | null;
  turntable(playerId: string, frames: number, signal: AbortSignal): Promise<string[] | null>;
  setSeating(seated: string | null, taken: readonly string[]): void;
  use(): void;
  dispose(): void;
}

export interface ShopSceneOptions {
  canvas: HTMLCanvasElement;
  assets: ShopAssets;
  recipeId: string;
  quality: QualityLevel;
  onStats?: (stats: SceneStats) => void;
  onFrameMetrics?: (metrics: FrameMeasurement | null) => void;
  onState?: (state: SceneState) => void;
  onError?: (message: string) => void;
  onNearbyAction?: (action: NearbyAction | null) => void;
  onSeatRequest?: (seatId: string, from: PlayerState) => void;
  onLeaveRequest?: () => void;
  onInteract?: (playerId: string) => void;
  onDistances?: (distances: Readonly<Record<string, number>>) => void;
  onFindBearing?: (bearing: number | null) => void;
  onFindReached?: () => void;
}

export interface OtherPlayer extends Placement {
  readonly account: boolean;
}

const YAW = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 } as const;
const CONTEXT_RESTORE_DELAY = 400;
const SEAT_CLIPS = ['sit_down', 'stand_up'] as const;
const STATS_INTERVAL = 0.5;
const PERSON_TAP_BODY = { radius: 0.4, height: 1.8 };

function shown(object: THREE.Object3D): boolean {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) {
    if (!node.visible) return false;
  }
  return true;
}

function blockerHit(hit: THREE.Intersection): BlockerHit {
  const material = (hit.object as THREE.Mesh).material;
  const surface = Array.isArray(material) ? material[hit.face?.materialIndex ?? 0] : material;
  return {
    distance: hit.distance,
    point: hit.point,
    planes: surface?.clippingPlanes ?? [],
    seen: shown(hit.object) && surface !== undefined && !surface.transparent,
  };
}
const AVATAR_STILL_SIZE: Record<AvatarStill, { width: number; height: number }> = {
  'full-body': { width: 480, height: 640 },
  portrait: { width: 256, height: 256 },
};
const TURNTABLE_SIZE = { width: 420, height: 560 };
const TURNTABLE_FRAMES_PER_TICK = 2;

export async function loadShopAssets(base: string): Promise<ShopAssets> {
  const json = async <T>(path: string): Promise<T> => {
    const response = await fetch(`${base}/${path}`);
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.json() as Promise<T>;
  };
  const [config, ids] = await Promise.all([
    json<ShopAssets['config']>('assets.config.json'),
    json<string[]>('recipes/index.json'),
  ]);
  const recipes = Object.fromEntries(
    await Promise.all(
      ids.map(async (id) => [id, await json<ShopRecipe>(`recipes/${id}.json`)] as const),
    ),
  );
  const loader = new GLTFLoader();
  const model = (file: string) => loader.loadAsync(modelUrl(file, { config, base }));
  const [station, room, signs, player, contactShadow] = await Promise.all([
    model(kitByName(config, 'station-parts')!.file),
    model(kitByName(config, 'room-kit')!.file),
    model(kitByName(config, 'sign-parts')!.file),
    model(config.character.file),
    model(kitByName(config, 'contact-shadow')!.file),
  ]);
  return {
    config,
    ids,
    recipes,
    station,
    room,
    signs,
    player,
    contactShadow,
    anchors: { ...kitAnchors(station.parser.json), ...kitAnchors(room.parser.json) },
    rows: paletteRows(config.palette),
  };
}

function disposeGroup(group: THREE.Group): void {
  group.traverse((object) => {
    if ((object as THREE.InstancedMesh).isInstancedMesh) {
      const instanced = object as THREE.InstancedMesh;
      instanced.dispose();
      if (instanced.userData.ownedMaterial) {
        const materials = Array.isArray(instanced.material)
          ? instanced.material
          : [instanced.material];
        materials.forEach((material) => material.dispose());
      }
    } else if ((object as THREE.Mesh).isMesh && !(object as THREE.SkinnedMesh).isSkinnedMesh) {
      const mesh = object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
  });
  group.clear();
}

function disposeMaterials(materials: ShopMaterials): void {
  materials.surface.map?.dispose();
  materials.surface.emissiveMap?.dispose();
  for (const material of [materials.surface, materials.glow, materials.display, materials.decal]) {
    material.dispose();
  }
}

function spawnFor(recipe: ShopRecipe): Spawn {
  const { cells, door } = recipe.layout;
  const [width, depth] = cells;
  const [cx, cz] = doorwayCell(door, cells);
  const yaw = YAW[door.wall] + Math.PI;
  const inward = Math.min(1, Math.max(width, depth) - 1);
  return {
    x: (cx - (width - 1) / 2) * CELL_SIZE + Math.sin(yaw) * inward * CELL_SIZE,
    z: (cz - (depth - 1) / 2) * CELL_SIZE + Math.cos(yaw) * inward * CELL_SIZE,
    yaw,
  };
}

function describe(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason);
}

export function createShopScene(options: ShopSceneOptions): ShopScene {
  const { canvas, assets } = options;
  const onStats = options.onStats ?? (() => {});
  const onState = options.onState ?? (() => {});
  const onError = options.onError ?? (() => {});
  const onNearbyAction = options.onNearbyAction ?? (() => {});
  const onSeatRequest = options.onSeatRequest ?? (() => {});
  const onLeaveRequest = options.onLeaveRequest ?? (() => {});
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  renderer.localClippingEnabled = true;
  const camera = new THREE.PerspectiveCamera(FAR_FIELD_OF_VIEW, 1, 0.1, 80);
  const cutPlanes = cutaways([0, 0, 0], { minX: 0, maxX: 0, minZ: 0, maxZ: 0 }).map(
    ([x, y, z, constant]) => new THREE.Plane(new THREE.Vector3(x, y, z), constant),
  );
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = createBloomPass(THREE, UnrealBloomPass);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const content = new THREE.Group();
  scene.add(content);
  const clock = new THREE.Clock();
  const frameMeasurement = options.onFrameMetrics ? createFrameMeasurement() : null;
  const resetFrameMetrics = () => {
    frameMeasurement?.reset();
    options.onFrameMetrics?.(null);
  };
  const state: SceneState = {
    recipeId: options.recipeId,
    quality: options.quality,
    rebuilds: 0,
    frames: 0,
    restored: false,
    lost: false,
    ready: false,
    face: false,
    seatReady: false,
  };
  let lightingHandle: LightingHandle | null = null;
  let studio: { scene: THREE.Scene; lighting: LightingHandle } | null = null;

  function studioStage() {
    if (studio) return studio;
    const stage = new THREE.Scene();
    const lighting = applyLighting(THREE, {
      scene: stage,
      renderer,
      preset: lightingFor('character-studio'),
      RoomEnvironment,
      setExposure: false,
    });
    stage.add(createContactShadow(THREE, assets.contactShadow.scene, { width: 1.1, depth: 0.8 }));
    studio = { scene: stage, lighting };
    return studio;
  }

  function actorOf(playerId: string): THREE.Object3D | null {
    if (state.lost || renderer.getContext().isContextLost()) return null;
    return (
      Array.from(others.actors()).find(({ spot }) => spot.playerId === playerId)?.actor.root ?? null
    );
  }

  function inStudio<T>(root: THREE.Object3D, run: (pose: (turn: number) => void) => T): T {
    const stage = studioStage();
    const home = {
      parent: root.parent,
      position: root.position.clone(),
      quaternion: root.quaternion.clone(),
    };
    const autoClear = renderer.autoClear;
    stage.scene.add(root);
    const pose = (turn: number) => {
      root.position.set(0, 0, 0);
      root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
      root.updateMatrixWorld(true);
    };
    pose(0);
    renderer.autoClear = true;
    try {
      return run(pose);
    } finally {
      renderer.autoClear = autoClear;
      home.parent?.add(root);
      root.position.copy(home.position);
      root.quaternion.copy(home.quaternion);
      root.updateMatrixWorld(true);
      composer.render();
    }
  }

  function framedShot(root: THREE.Object3D, preset: ShotPreset) {
    return frameAvatar(THREE, new THREE.Box3().setFromObject(root), preset);
  }

  function captureMatte(shot: THREE.Camera, size: { width: number; height: number }) {
    const stage = studioStage();
    const source = renderer.domElement;
    const ratio = size.width / size.height;
    const pixels = renderer.getPixelRatio();
    const crop = {
      width: Math.floor(Math.min(source.width, source.height * ratio)),
      height: Math.floor(Math.min(source.height, source.width / ratio)),
    };
    const frame = document.createElement('canvas');
    frame.width = size.width;
    frame.height = size.height;
    const context = frame.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    const take = (backdrop: string) => {
      stage.lighting.update({ background: backdrop });
      renderer.setViewport(0, 0, crop.width / pixels, crop.height / pixels);
      renderer.setScissor(0, 0, crop.width / pixels, crop.height / pixels);
      renderer.setScissorTest(true);
      renderer.render(stage.scene, shot);
      context.clearRect(0, 0, size.width, size.height);
      context.drawImage(
        source,
        0,
        source.height - crop.height,
        crop.width,
        crop.height,
        0,
        0,
        size.width,
        size.height,
      );
      return context.getImageData(0, 0, size.width, size.height).data;
    };
    try {
      const dark = take('#000000');
      const light = take('#ffffff');
      context.putImageData(new ImageData(matteFromBackdrops(dark, light), size.width), 0, 0);
    } finally {
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, source.width / pixels, source.height / pixels);
    }
    return frame;
  }
  let materialSets: ShopMaterials[] = [];
  let player: Player | null = null;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const spotOf = ({ playerId, x, z, account }: OtherPlayer) => ({ playerId, x, z, account });
  const others = createRoster<{ actor: Player; spot: ReturnType<typeof spotOf> }, OtherPlayer>({
    create(person) {
      const actor = createPlayer(THREE, assets.player, person);
      content.add(actor.root);
      return { actor, spot: spotOf(person) };
    },
    place(other, person) {
      other.actor.moveTo(person);
      other.spot = spotOf(person);
    },
    remove({ actor }) {
      content.remove(actor.root);
      actor.dispose();
    },
  });
  const controls = createControls(canvas, window);
  const walk = createWalk({ x: 0, z: 0, yaw: 0 }, []);
  let orbit = DEFAULT_ORBIT;
  let openFloor: FloorBox = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  let furniture: FloorBox[] = [];
  let seats: Seat[] = [];
  let entrance: Spawn = { x: 0, z: 0, yaw: 0 };
  let signs: SignGroup | null = null;
  let doorWall: WallSide = 'south';
  let nearby: NearbyAction | null = null;
  let takenSeats: ReadonlySet<string> = new Set();
  let seatedAt: string | null = null;
  let stationGroup: THREE.Object3D | null = null;
  let tapBlockers: THREE.Object3D[] = [];
  let seatDrive: SeatDrive<Seat> | null = null;
  let chairOut = 0;
  let chairShadows = new Map<string, THREE.Mesh>();
  let contactShadowsEnabled = true;
  const contactShadows = new Set<THREE.Mesh>();
  let standing: PlayerState = { x: 0, z: 0, yaw: 0 };
  let distancesKey = '';
  let finding: string | null = null;
  let findBearing: number | null = null;
  const findMarker = createFindMarker(THREE);
  scene.add(findMarker.root);
  const projected = new THREE.Vector3();
  let frames = 0;
  let elapsed = 0;

  const emit = () => onState({ ...state });

  function resize(): void {
    const host = canvas.parentElement ?? canvas;
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function applyQuality(): void {
    resetFrameMetrics();
    const preset = QUALITY_PRESETS[state.quality];
    const ratio = pixelRatioFor(state.quality, window.devicePixelRatio);
    renderer.setPixelRatio(ratio);
    composer.setPixelRatio(ratio);
    const recipe = assets.recipes[state.recipeId];
    if (lightingHandle && recipe) {
      const baseIntensity = lightingFor(recipe.lighting).environment.intensity;
      lightingHandle.update({
        environment: { intensity: baseIntensity * preset.environmentIntensity },
      });
    }
    bloom.enabled = preset.bloom;
    renderer.shadowMap.enabled = false;
    for (const shadow of contactShadows) {
      shadow.visible = contactShadowsEnabled && preset.shadowTechnique === 'contact';
    }
    resize();
  }

  function relight(recipe: ShopRecipe): void {
    lightingHandle?.dispose();
    lightingHandle = applyLighting(THREE, {
      scene,
      renderer,
      bloomPass: bloom,
      preset: lightingFor(recipe.lighting),
      room: { width: recipe.layout.cells[0], depth: recipe.layout.cells[1] },
      RoomEnvironment,
    });
    applyQuality();
  }

  function play(delta: number): void {
    if (!player) return;
    const turn = controls.takeTurn();
    const zoom = controls.takeZoom();
    orbit = zoomOrbit(turnOrbit(orbit, turn.right, turn.down), zoom);
    driveSeat(delta);
    const frame = walk.advance(delta, controls.intent(), orbit.yaw);
    if (
      frameMeasurement &&
      (turn.right !== 0 ||
        turn.down !== 0 ||
        zoom !== 0 ||
        frame.player.x !== player.root.position.x ||
        frame.player.z !== player.root.position.z ||
        frame.player.yaw !== player.root.rotation.y)
    ) {
      resetFrameMetrics();
    }
    player.moveTo(frame.player);
    if (frame.clip) player.playClip(frame.clip);
    if (!walk.held()) standing = frame.player;
    const spots = Array.from(others.actors(), (other) => other.spot);
    const inReach = walk.held()
      ? null
      : nearbyActionOf(
          nearestAction(frame.player, [...seatActions(seats, takenSeats), ...personActions(spots)]),
        );
    if (inReach?.id !== nearby?.id) {
      nearby = inReach;
      onNearbyAction(inReach);
    }
    if (controls.takeUse()) use();
    reportDistances(frame.player, spots);
    trackFinding(frame.player, spots);
    const pose = cameraPose(frame.player, orbit);
    const eye = clearEye(pose, furniture);
    const lens = fieldOfView(eyeDistance(eye, pose.target));
    if (camera.fov !== lens) {
      camera.fov = lens;
      camera.updateProjectionMatrix();
    }
    camera.position.set(...eye);
    camera.lookAt(...pose.target);
    cutaways(eye, openFloor).forEach(([x, y, z, constant], index) => {
      cutPlanes[index]?.set(new THREE.Vector3(x, y, z), constant);
    });
    if (signs) signs.visible = !wallIsCut(eye, openFloor, doorWall);
  }

  function use(): void {
    if (seatedAt !== null) onLeaveRequest();
    else if (nearby?.label === 'sit') onSeatRequest(nearby.target, standing);
    else if (nearby?.label === 'interact') options.onInteract?.(nearby.target);
  }

  function reportDistances(
    me: PlayerState,
    spots: readonly { playerId: string; x: number; z: number }[],
  ): void {
    const distances = distancesFrom(me, spots);
    const key = JSON.stringify(distances);
    if (key === distancesKey) return;
    distancesKey = key;
    options.onDistances?.(distances);
  }

  function reportBearing(bearing: number | null): void {
    if (bearing === findBearing) return;
    findBearing = bearing;
    options.onFindBearing?.(bearing);
  }

  function trackFinding(
    me: PlayerState,
    spots: readonly { playerId: string; x: number; z: number }[],
  ): void {
    const target = finding === null ? null : spots.find((spot) => spot.playerId === finding);
    if (!target) {
      findMarker.hide();
      reportBearing(null);
      return;
    }
    if (floorDistance(target, me) <= PERSON_REACH) {
      finding = null;
      findMarker.hide();
      reportBearing(null);
      options.onFindReached?.();
      return;
    }
    findMarker.show(target.x, target.z);
    projected.set(target.x, 1, target.z).project(camera);
    reportBearing(screenBearing(projected));
  }

  function driveSeat(delta: number): void {
    if (!seatDrive || !player) return;
    const frame = seatDrive.step(delta, walk.position());
    const seatReady = seatDrive.ready();
    if (state.seatReady !== seatReady) {
      state.seatReady = seatReady;
      emit();
    }
    if (frame.hold) walk.hold(frame.hold);
    else walk.release();
    if (frame.clip) player.playClip(frame.clip);
    if (frame.seat && stationGroup && frame.chair !== chairOut) {
      const { part, index, position, yaw } = frame.seat.mount;
      const [dx, dz] = slideBack(yaw, frame.chair);
      const [x = 0, y = 0, z = 0] = position;
      placeInstance(THREE, stationGroup, part, index, [x + dx, y, z + dz], yaw);
      chairShadows.get(frame.seat.seatId)?.position.set(x + dx, y + 0.012, z + dz);
      chairOut = frame.chair;
    }
  }

  function applySeating(resumed = false): void {
    if (!seatDrive) return;
    const seat = seats.find((candidate) => candidate.seatId === seatedAt);
    if (!seat) seatDrive.stand();
    else if (resumed) seatDrive.seat(seat);
    else if (!seatDrive.seated()) seatDrive.sit(seat, standing);
  }

  function applyMonitorEmissive(activeSeatId: string | null): void {
    if (stationGroup) setActiveMonitorScreens(stationGroup, seats, activeSeatId);
  }

  function clearContent(): void {
    others.clear();
    disposeGroup(content);
    if (signs) disposeSigns(signs);
    signs = null;
    tapBlockers = [];
    player?.dispose();
    player = null;
    chairShadows.clear();
    contactShadows.clear();
    materialSets.forEach(disposeMaterials);
    materialSets = [];
    seats = [];
    if (nearby !== null) {
      nearby = null;
      onNearbyAction(null);
    }
  }

  function build(resume = false): void {
    resetFrameMetrics();
    clearContent();
    const recipe = assets.recipes[state.recipeId];
    if (!recipe) throw new Error(`unknown recipe ${state.recipeId}`);
    const materialsOf = (kit: GLTF): ShopMaterials => {
      const materials = shopMaterials(THREE, recipe, assets.rows, {
        lightmap: kitLightmap(kit.scene),
      });
      for (const material of Object.values(materials)) material.clippingPlanes = cutPlanes;
      materialSets.push(materials);
      return materials;
    };
    const room = roomPlan(recipe);
    const stations = shopPlan(recipe, assets.anchors);
    const stationBoxes = collisionBoxes(stations, assets.anchors);
    const stationSeats = shopSeats(stations, assets.anchors);
    const obstacles = [
      ...collisionBoxes(room, assets.anchors),
      ...stationBoxes,
      ...shopPerimeter(recipe.layout.cells),
    ];
    entrance = spawnFor(recipe);
    const spawn = resume ? walk.position() : entrance;
    const roomGroup = buildShop(THREE, assets.room.scene, room, materialsOf(assets.room));
    content.add(roomGroup);
    stationGroup = buildShop(THREE, assets.station.scene, stations, materialsOf(assets.station));
    content.add(stationGroup);
    chairShadows = new Map(
      stationSeats.map((seat) => {
        const shadow = createContactShadow(THREE, assets.contactShadow.scene, {
          width: 0.9,
          depth: 0.9,
        });
        const [x = 0, y = 0, z = 0] = seat.mount.position;
        shadow.position.set(x, y + 0.012, z);
        shadow.visible = contactShadowsEnabled;
        contactShadows.add(shadow);
        stationGroup!.add(shadow);
        return [seat.seatId, shadow];
      }),
    );
    const signMaterials = materialsOf(assets.signs);
    signs = buildSigns(
      THREE,
      assets.signs.scene,
      recipe,
      signMaterials,
      document.createElement('canvas'),
    );
    const wallCuts = cutPlanes.slice(0, WALL_CUT_PLANES);
    for (const material of [...Object.values(signMaterials), signs.userData.text]) {
      material.clippingPlanes = wallCuts;
    }
    content.add(signs);
    tapBlockers = [roomGroup, stationGroup, signs];
    player = createPlayer(THREE, assets.player, spawn);
    const playerShadow = createContactShadow(THREE, assets.contactShadow.scene, {
      width: 1.1,
      depth: 0.8,
    });
    playerShadow.visible = contactShadowsEnabled;
    contactShadows.add(playerShadow);
    player.root.add(playerShadow);
    content.add(player.root);
    walk.place(spawn, obstacles);
    furniture = stationBoxes;
    seats = stationSeats;
    const lengthOf = (name: string) =>
      assets.player.animations.find((animation) => animation.name === name)?.duration ?? 0;
    seatDrive = createSeatDrive({
      sit_down: lengthOf(SEAT_CLIPS[0]),
      stand_up: lengthOf(SEAT_CLIPS[1]),
    });
    chairOut = 0;
    state.seatReady = false;
    applySeating(true);
    applyMonitorEmissive(seatedAt);
    openFloor = shopOpenFloor(recipe.layout.cells);
    doorWall = recipe.layout.door.wall;
    if (!resume) orbit = { ...DEFAULT_ORBIT, yaw: spawn.yaw + CORNER_VIEW_TURN };
    others.rebuild();
    relight(recipe);
    play(0);
    state.rebuilds += 1;
    state.frames = 0;
    state.ready = true;
    state.face = player.hasFace;
    emit();
  }

  function rebuild(resume = false): void {
    try {
      build(resume);
    } catch (reason) {
      clearContent();
      state.ready = false;
      emit();
      onError(describe(reason));
    }
  }

  function tick(): void {
    if (state.lost || renderer.getContext().isContextLost()) return;
    const delta = clock.getDelta();
    play(delta);
    player?.update(delta);
    for (const { actor } of others.actors()) actor.update(delta);
    renderer.info.reset();
    composer.render();
    if (frameMeasurement && !document.hidden) {
      const measurement = frameMeasurement.sample(performance.now());
      if (measurement) options.onFrameMetrics?.(measurement);
    }
    frames += 1;
    elapsed += delta;
    state.frames += 1;
    if (state.frames === 1) emit();
    if (elapsed >= STATS_INTERVAL) {
      onStats({
        fps: Math.round(frames / elapsed),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      });
      frames = 0;
      elapsed = 0;
    }
  }

  const onContextLost = (event: Event) => {
    event.preventDefault();
    resetFrameMetrics();
    state.lost = true;
    state.ready = false;
    clearContent();
    lightingHandle?.dispose();
    lightingHandle = null;
    emit();
  };
  const onContextRestored = () => {
    state.lost = false;
    state.restored = true;
    resize();
    controls.takeTurn();
    controls.takeZoom();
    controls.takeUse();
    rebuild(true);
    renderer.setAnimationLoop(tick);
  };
  document.addEventListener('visibilitychange', resetFrameMetrics);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement ?? canvas);

  function dispose(): void {
    renderer.setAnimationLoop(null);
    controls.dispose();
    document.removeEventListener('visibilitychange', resetFrameMetrics);
    observer.disconnect();
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    clearContent();
    findMarker.dispose();
    lightingHandle?.dispose();
    lightingHandle = null;
    studio?.lighting.dispose();
    studio = null;
    composer.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }

  try {
    applyQuality();
    build();
  } catch (reason) {
    dispose();
    throw reason;
  }

  renderer.setAnimationLoop(tick);

  return {
    setRecipe(id) {
      if (!assets.recipes[id]) return;
      state.recipeId = id;
      rebuild();
    },
    setContactShadows(enabled) {
      resetFrameMetrics();
      contactShadowsEnabled = enabled;
      for (const shadow of contactShadows) {
        shadow.visible = enabled && QUALITY_PRESETS[state.quality].shadowTechnique === 'contact';
      }
    },
    setQuality(level) {
      state.quality = level;
      applyQuality();
      emit();
    },
    lightingPresetId() {
      return lightingHandle?.preset.id ?? '';
    },
    rendererName() {
      const gl = renderer.getContext();
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return String(
        info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      );
    },
    seats() {
      return seats;
    },
    entrance() {
      return entrance;
    },
    setOthers(people) {
      others.sync(people);
    },
    setFinding(playerId) {
      finding = playerId;
      if (playerId === null) {
        findMarker.hide();
        reportBearing(null);
      }
    },
    pickPlayer(clientX, clientY) {
      const bounds = canvas.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) return null;
      pointer.set(
        ((clientX - bounds.left) / bounds.width) * 2 - 1,
        -((clientY - bounds.top) / bounds.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      return pickUpright(
        raycaster.ray,
        Array.from(others.actors(), (other) => other.spot),
        PERSON_TAP_BODY,
        firstBlocker(raycaster.intersectObjects(tapBlockers, true).map(blockerHit)),
      );
    },
    portrait(playerId, still) {
      const root = actorOf(playerId);
      if (!root) return null;
      return inStudio(
        root,
        () =>
          captureMatte(framedShot(root, AVATAR_SHOTS[still]), AVATAR_STILL_SIZE[still])?.toDataURL(
            'image/png',
          ) ?? null,
      );
    },
    async turntable(playerId, frames, signal) {
      const shots: string[] = [];
      const first = actorOf(playerId);
      if (!first) return null;
      const shot = inStudio(first, () => framedShot(first, AVATAR_SHOTS.turntable));
      while (shots.length < frames) {
        await new Promise((next) => requestAnimationFrame(next));
        if (signal.aborted) return null;
        const root = actorOf(playerId);
        if (!root) return null;
        const captured = inStudio(root, (pose) => {
          for (let step = 0; step < TURNTABLE_FRAMES_PER_TICK && shots.length < frames; step += 1) {
            pose((shots.length / frames) * Math.PI * 2);
            const frame = captureMatte(shot, TURNTABLE_SIZE);
            if (!frame) return false;
            shots.push(frame.toDataURL('image/webp', 0.9));
          }
          return true;
        });
        if (!captured) return null;
      }
      return shots;
    },
    setSeating(seated, taken) {
      seatedAt = seated;
      takenSeats = new Set(taken);
      applySeating();
      applyMonitorEmissive(seated);
    },
    use,
    simulateContextLoss() {
      const extension = renderer.getContext().getExtension('WEBGL_lose_context');
      if (!extension) return false;
      extension.loseContext();
      setTimeout(() => extension.restoreContext(), CONTEXT_RESTORE_DELAY);
      return true;
    },
    dispose,
  };
}
