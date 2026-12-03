import {
  EMISSIVE_SCALE,
  LIGHT_BUDGET,
  NIGHT_SKY,
  OUTDOOR_LIGHTING,
  STANDARD_BLOOM,
  applyLighting,
  applyWeatherToOutdoor,
  clampEmissiveIntensity,
  createNightSkyTexture,
  isWithinEmissiveScale,
  nightSkyGradientStops,
  renderNightSkyCanvas,
  setupOutdoorEnvironment,
} from './lighting.mjs';
import { YAW, snap } from './shop-look.mjs';
import { kitNameOf } from './model-source.mjs';
import {
  FIREWORK_COLORS,
  HOLIDAY_SCHEDULE,
  createFireworksSystem,
  getHolidayEvent,
  isHolidayFireworks,
} from './fireworks.mjs';
import {
  TRANSITION_PROBABILITIES,
  WEATHER_CONFIG,
  WEATHER_STATES,
  applyQualityLevel,
  calculateRoadRoughness,
  createRainSystem,
  getWeatherAtTime,
  getWeatherSequence,
  hashSeed,
  interpolateWeather,
  pickNextWeather,
} from './weather.mjs';

export {
  EMISSIVE_SCALE,
  LIGHT_BUDGET,
  NIGHT_SKY,
  OUTDOOR_LIGHTING,
  STANDARD_BLOOM,
  applyLighting,
  applyWeatherToOutdoor,
  clampEmissiveIntensity,
  createNightSkyTexture,
  isWithinEmissiveScale,
  nightSkyGradientStops,
  renderNightSkyCanvas,
  setupOutdoorEnvironment,
  FIREWORK_COLORS,
  HOLIDAY_SCHEDULE,
  createFireworksSystem,
  getHolidayEvent,
  isHolidayFireworks,
  TRANSITION_PROBABILITIES,
  WEATHER_CONFIG,
  WEATHER_STATES,
  applyQualityLevel,
  calculateRoadRoughness,
  createRainSystem,
  getWeatherAtTime,
  getWeatherSequence,
  hashSeed,
  interpolateWeather,
  pickNextWeather,
};

export const STREET_CELL = 4;
export const STOREY_HEIGHT = 3.8;
export const LOT_CELLS = 2;
export const SIDEWALK_TOP = 0.15;
const ROAD_SURFACE_PATTERN = /^(?:road_[abcd]|(?:lane|junction)_[abc])(?:_\d+(?:_\d+)?)?$/;

export function isRoadSurfacePart(name) {
  return ROAD_SURFACE_PATTERN.test(name ?? '');
}
const SIDEWALK_DEPTH = 1;
const ROAD_VARIANT = { straight: 'a', corner: 'b', tee: 'c', cross: 'd' };
const DEFAULT_KIT = 'street-parts';
const OUTWARD = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] };
const ALONG = { south: [1, 0], north: [-1, 0], east: [0, -1], west: [0, 1] };
const OPPOSITE = { south: 'north', north: 'south', east: 'west', west: 'east' };
const DEFAULT_VARIANTS = {
  sidewalk: 'a',
  pole: 'a',
  wires: 'a',
  lamp: 'a',
  bin: 'a',
  planter: 'a',
  board: 'a',
  shopfront: 'a',
  storey: 'a',
  roof: 'a',
};

function cellCentre([x, z], [width, depth]) {
  return [(x - (width - 1) / 2) * STREET_CELL, (z - (depth - 1) / 2) * STREET_CELL];
}

function variantOf(block, slot, override) {
  return override ?? block.variants?.[slot] ?? DEFAULT_VARIANTS[slot] ?? 'a';
}

function placement(slot, variant, [x, z], yaw, y = 0, extra = {}) {
  return {
    kit: DEFAULT_KIT,
    slot,
    part: `${slot}_${variant}`,
    position: [snap(x), snap(y), snap(z)],
    yaw,
    ...extra,
  };
}

export function roadPlacements(block) {
  return (block.roads ?? []).map((road) =>
    placement(
      'road',
      ROAD_VARIANT[road.kind],
      cellCentre(road.cell, block.cells),
      YAW[road.facing ?? 'south'],
    ),
  );
}

export function sidewalkPlacements(block) {
  return (block.sidewalks ?? []).map((walk) => {
    const [cx, cz] = cellCentre(walk.cell, block.cells);
    const [ox, oz] = OUTWARD[walk.side];
    const inset = STREET_CELL / 2 - SIDEWALK_DEPTH / 2;
    return placement(
      'sidewalk',
      variantOf(block, 'sidewalk'),
      [cx + ox * inset, cz + oz * inset],
      YAW[OPPOSITE[walk.side]],
    );
  });
}

export function lotFrontage(lot, block) {
  const [x, z] = lot.cell;
  const corner = cellCentre([x, z], block.cells);
  const far = cellCentre([x + LOT_CELLS - 1, z + LOT_CELLS - 1], block.cells);
  const centre = [(corner[0] + far[0]) / 2, (corner[1] + far[1]) / 2];
  const [ox, oz] = OUTWARD[lot.facing];
  const half = (LOT_CELLS * STREET_CELL) / 2;
  return {
    centre: [centre[0] + ox * half, centre[1] + oz * half],
    outward: [ox, oz],
    along: ALONG[lot.facing],
    yaw: YAW[lot.facing],
  };
}

export function facadePlacements(block) {
  return (block.lots ?? [])
    .filter((lot) => lot.kind !== 'empty')
    .flatMap((lot) => {
      const { centre, along, yaw } = lotFrontage(lot, block);
      const storeys = lot.storeys ?? [variantOf(block, 'storey')];
      const columns = [-STREET_CELL / 2, STREET_CELL / 2];
      return columns.flatMap((offset) => {
        const at = [centre[0] + along[0] * offset, centre[1] + along[1] * offset];
        return [
          placement('shopfront', variantOf(block, 'shopfront'), at, yaw, 0, { lot: lot.id }),
          ...storeys.map((variant, index) =>
            placement('storey', variant, at, yaw, STOREY_HEIGHT * (index + 1), { lot: lot.id }),
          ),
          placement(
            'roof',
            variantOf(block, 'roof', lot.roof),
            at,
            yaw,
            STOREY_HEIGHT * (storeys.length + 1),
            {
              lot: lot.id,
            },
          ),
        ];
      });
    });
}

function propPlacement(block, prop, origin, yawBase) {
  const yaw = prop.facing ? YAW[prop.facing] : yawBase;
  return placement(
    prop.slot,
    variantOf(block, prop.slot, prop.variant),
    [origin[0] + prop.at[0], origin[1] + prop.at[1]],
    yaw,
    SIDEWALK_TOP,
    { kit: prop.kit ?? DEFAULT_KIT },
  );
}

export function propPlacements(block) {
  const [width, depth] = block.cells;
  const originBlock = [
    (-(width - 1) / 2) * STREET_CELL - STREET_CELL / 2,
    (-(depth - 1) / 2) * STREET_CELL - STREET_CELL / 2,
  ];
  const own = (block.props ?? []).map((prop) => propPlacement(block, prop, originBlock, 0));
  const lotProps = (block.lots ?? []).flatMap((lot) => {
    const { centre, along, outward, yaw } = lotFrontage(lot, block);
    return (lot.props ?? []).map((prop) =>
      propPlacement(
        block,
        {
          ...prop,
          at: [
            along[0] * prop.at[0] + outward[0] * prop.at[1],
            along[1] * prop.at[0] + outward[1] * prop.at[1],
          ],
        },
        centre,
        yaw,
      ),
    );
  });
  return [...own, ...lotProps];
}

export function wirePlacements(poles, block) {
  const sorted = [...poles].sort(
    (a, b) => a.position[2] - b.position[2] || a.position[0] - b.position[0],
  );
  const wires = [];
  const near = (a, b) => Math.abs(a - b) < 0.001;
  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) {
      const a = sorted[i].position;
      const b = sorted[j].position;
      const middle = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
      if (near(a[2], b[2]) && near(Math.abs(a[0] - b[0]), STREET_CELL)) {
        wires.push(placement('wires', variantOf(block, 'wires'), middle, 0, a[1]));
      } else if (near(a[0], b[0]) && near(Math.abs(a[2] - b[2]), STREET_CELL)) {
        wires.push(placement('wires', variantOf(block, 'wires'), middle, Math.PI / 2, a[1]));
      }
    }
  }
  return wires;
}

export function streetPlan(block) {
  const props = propPlacements(block);
  const poles = props.filter((item) => item.slot === 'pole');
  return [
    ...roadPlacements(block),
    ...sidewalkPlacements(block),
    ...facadePlacements(block),
    ...props,
    ...wirePlacements(poles, block),
  ];
}

export function sidewalkWaypoints(block) {
  return sidewalkPlacements(block).map((walk) => [walk.position[0], walk.position[2]]);
}

export function roadLane(block) {
  return roadPlacements(block)
    .map((road) => [road.position[0], road.position[2]])
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

function lotCells(lot) {
  const cells = [];
  for (let dx = 0; dx < LOT_CELLS; dx += 1) {
    for (let dz = 0; dz < LOT_CELLS; dz += 1) cells.push(`${lot.cell[0] + dx},${lot.cell[1] + dz}`);
  }
  return cells;
}

export function blockIssues(block, kits) {
  const issues = [];
  const [width, depth] = block.cells;
  const roads = new Set((block.roads ?? []).map((road) => road.cell.join(',')));
  const taken = new Map();
  for (const lot of block.lots ?? []) {
    const [x, z] = lot.cell;
    if (x + LOT_CELLS > width || z + LOT_CELLS > depth)
      issues.push(`lot ${lot.id} leaves the block`);
    for (const cell of lotCells(lot)) {
      if (roads.has(cell)) issues.push(`lot ${lot.id} covers road cell ${cell}`);
      if (taken.has(cell)) issues.push(`lot ${lot.id} overlaps lot ${taken.get(cell)} at ${cell}`);
      taken.set(cell, lot.id);
    }
  }
  return [
    ...issues,
    ...missingParts(streetPlan(block), kits).map((part) => `${part} is not registered`),
  ];
}

export function missingParts(plan, kits) {
  const known = new Map(
    (Array.isArray(kits) ? kits : [kits])
      .filter(Boolean)
      .map((kit) => [
        kitNameOf(kit.file),
        new Set(
          Object.entries(kit.slots ?? {}).flatMap(([slot, spec]) =>
            spec.variants.map((variant) => `${slot}_${variant}`),
          ),
        ),
      ]),
  );
  return [...new Set(plan.map((item) => `${item.kit ?? DEFAULT_KIT}/${item.part}`))].filter(
    (part) => {
      const [kit, name] = part.split('/');
      return !known.get(kit)?.has(name);
    },
  );
}

export function referenceActorPosition(
  block,
  parkedVehicles = [],
  vehicleKit = null,
  streetKits = null,
) {
  const obstacles = [
    ...propPlacements(block).map((prop) => ({
      ...prop,
      size: (Array.isArray(streetKits)
        ? streetKits.find((kit) => kit.file.slice(0, -4) === prop.kit)
        : streetKits
      )?.slots?.[prop.slot]?.size,
    })),
    ...parkedVehicles.map((vehicle) => ({
      ...vehicle,
      size: vehicleKit?.slots?.[vehicle.slot]?.size,
    })),
  ];
  if (obstacles.some((item) => !item.size || !Number.isFinite(item.yaw))) return null;
  const sidewalks = sidewalkPlacements(block).sort(
    (a, b) => Math.hypot(a.position[0], a.position[2]) - Math.hypot(b.position[0], b.position[2]),
  );
  for (const sidewalk of sidewalks) {
    for (const offset of [0, 1, -1]) {
      const x = sidewalk.position[0] + Math.cos(sidewalk.yaw) * offset;
      const z = sidewalk.position[2] - Math.sin(sidewalk.yaw) * offset;
      if (
        obstacles.every((item) => {
          const dx = x - item.position[0];
          const dz = z - item.position[2];
          const cosine = Math.cos(item.yaw);
          const sine = Math.sin(item.yaw);
          const localX = cosine * dx - sine * dz;
          const localZ = sine * dx + cosine * dz;
          return (
            Math.abs(localX) > item.size[0] / 2 + 0.3 || Math.abs(localZ) > item.size[2] / 2 + 0.3
          );
        })
      )
        return [x, SIDEWALK_TOP, z];
    }
  }
  return null;
}
