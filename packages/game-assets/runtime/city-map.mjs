import { DEFAULT_STOP_OFFSET } from './traffic.mjs';
import { streetPlan, blockIssues } from './street-look.mjs';
import { YAW, snap } from './shop-look.mjs';
import { createJunctionPlan } from './signal-phases.mjs';

const opposite = { north: 'south', south: 'north', east: 'west', west: 'east' };
const vectors = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
const key = ([x, z]) => `${x},${z}`;
const gridKey = ([x, z], grid, slot) =>
  `${slot}:${Math.round((x / grid) * 2)},${Math.round((z / grid) * 2)}`;
const normalizeYaw = (yaw) => {
  const angle = yaw % (2 * Math.PI);
  return angle <= -Math.PI ? angle + 2 * Math.PI : angle > Math.PI ? angle - 2 * Math.PI : angle;
};
const cellsOverlap = (a, b) => Math.abs(a[0] - b[0]) < 1 && Math.abs(a[1] - b[1]) < 1;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const scale = (p, factor) => [p[0] * factor, p[1] * factor];
const blockFor = (blocks, ref) =>
  Array.isArray(blocks) ? blocks.find((block) => block.id === ref) : blocks[ref];
const registered = (config, item) => {
  const kit = config.kits.find((entry) => entry.file === `${item.kit}.glb`);
  const slot = kit?.slots?.[item.slot];
  return Boolean(slot && (!item.variant || slot.variants.includes(item.variant)));
};
const pendingFor = (map, item) =>
  (map.pending ?? []).find(
    (entry) =>
      entry.kit === item.kit &&
      entry.slot === item.slot &&
      (!entry.variant || entry.variant === item.variant),
  );
const onRoad = (point, road) =>
  (road.from[0] === road.to[0] &&
    point[0] === road.from[0] &&
    point[1] >= Math.min(road.from[1], road.to[1]) &&
    point[1] <= Math.max(road.from[1], road.to[1])) ||
  (road.from[1] === road.to[1] &&
    point[1] === road.from[1] &&
    point[0] >= Math.min(road.from[0], road.to[0]) &&
    point[0] <= Math.max(road.from[0], road.to[0]));
const lotCells = (lot) =>
  Array.from({ length: lot.size[0] }, (_, x) =>
    Array.from({ length: lot.size[1] }, (_, z) => [lot.at[0] + x, lot.at[1] + z]),
  ).flat();
const roadCovers = (point, road) => {
  const width = road.tier === 'alley' || !road.lanes ? 1 : road.lanes.forward + road.lanes.backward;
  const along = road.from[0] === road.to[0] ? 1 : 0;
  const across = 1 - along;
  return (
    point[along] > Math.min(road.from[along], road.to[along]) - 1 &&
    point[along] < Math.max(road.from[along], road.to[along]) + 1 &&
    Math.abs(point[across] - road.from[across]) < (width + 1) / 2
  );
};
const blockCell = (block, placement, cell) => {
  const [x, z] = cell;
  const [width, depth] = block.cells;
  const rotated = {
    0: [x, z],
    90: [z, width - 1 - x],
    180: [width - 1 - x, depth - 1 - z],
    270: [depth - 1 - z, x],
  };
  return add(placement.at, rotated[placement.rotation]);
};

export function cityMapIssues(map, { blocks, config }) {
  const issues = [];
  const report = (code, path) => {
    if (!issues.some((issue) => issue.code === code && issue.path === path))
      issues.push({ code, path, message: code });
  };
  for (const [di, district] of map.districts.entries()) {
    const base = `districts[${di}]`;
    const occupied = new Set();
    for (const category of ['roads', 'junctions', 'lots']) {
      const ids = new Set();
      for (const [index, item] of district[category].entries()) {
        if (ids.has(item.id)) report('duplicate-id', `${base}.${category}[${index}].id`);
        ids.add(item.id);
      }
    }
    for (const [bi, placement] of district.blocks.entries()) {
      const block = blockFor(blocks, placement.ref);
      if (!block) report('block-missing', `${base}.blocks[${bi}].ref`);
      else {
        const kit = config.kits.find((item) => item.file === 'street-parts.glb');
        for (const issue of blockIssues(block, kit)) {
          const code = issue.includes('covers road')
            ? 'lot-on-road'
            : issue.includes('overlaps')
              ? 'lot-overlap'
              : issue.includes('not in the street kit')
                ? 'unregistered'
                : 'block-invalid';
          report(code, `${base}.blocks[${bi}]`);
        }
        for (const lot of block.lots ?? []) {
          for (let x = 0; x < 2; x += 1)
            for (let z = 0; z < 2; z += 1) {
              const cell = blockCell(block, placement, add(lot.cell, [x, z]));
              if ([...occupied].some((value) => cellsOverlap(value.split(',').map(Number), cell)))
                report('lot-overlap', `${base}.blocks[${bi}]`);
              occupied.add(key(cell));
            }
        }
      }
    }
    for (const [ri, road] of district.roads.entries()) {
      const path = `${base}.roads[${ri}]`;
      if (road.from[0] !== road.to[0] && road.from[1] !== road.to[1]) {
        report('road-not-axis', path);
        continue;
      }
      for (const end of [road.from, road.to]) {
        const junction = district.junctions.find((item) => key(item.at) === key(end));
        if (junction) {
          const other = key(road.from) === key(end) ? road.to : road.from;
          const side = Object.keys(vectors).find(
            (name) =>
              vectors[name][0] === Math.sign(other[0] - end[0]) &&
              vectors[name][1] === Math.sign(other[1] - end[1]),
          );
          if (!junction.arms.some((arm) => arm.id === side && arm.road === road.id))
            report('road-end-no-arm', path);
        }
        const connected =
          district.junctions.some((j) => key(j.at) === key(end)) ||
          district.roads.some((other) => other !== road && onRoad(end, other)) ||
          map.districts.some(
            (other) =>
              other !== district &&
              other.roads.some((otherRoad) =>
                onRoad(add(end, district.origin), {
                  ...otherRoad,
                  from: add(otherRoad.from, other.origin),
                  to: add(otherRoad.to, other.origin),
                }),
              ),
          ) ||
          district.blocks.some((placement) => {
            const block = blockFor(blocks, placement.ref);
            return block?.roads.some((road) => {
              const [x, z] = road.cell;
              if (x !== 0 && z !== 0 && x !== block.cells[0] - 1 && z !== block.cells[1] - 1)
                return false;
              const point = blockCell(block, placement, road.cell);
              return Math.abs(point[0] - end[0]) + Math.abs(point[1] - end[1]) <= 1;
            });
          });
        if (!connected) report('road-gap', path);
      }
    }
    for (const [ji, junction] of district.junctions.entries()) {
      const path = `${base}.junctions[${ji}]`;
      if (junction.arms.length !== (junction.kind === 'tee' ? 3 : 4))
        report('junction-kind-arms', `${path}.arms`);
      const armIds = new Set();
      for (const [ai, arm] of junction.arms.entries()) {
        if (armIds.has(arm.id)) report('duplicate-id', `${path}.arms[${ai}].id`);
        armIds.add(arm.id);
      }
      const crossPart = { kit: 'street-parts', slot: 'road', variant: 'd' };
      if (
        junction.kind === 'cross' &&
        district.roads.some((road) => road.tier === 'alley' && onRoad(junction.at, road)) &&
        !registered(config, crossPart) &&
        !pendingFor(map, crossPart)
      )
        report('unregistered', path);
      for (const [ai, arm] of junction.arms.entries()) {
        const road = district.roads.find((entry) => entry.id === arm.road);
        const direction = vectors[arm.id];
        if (road && direction && Number.isFinite(arm.stopLine)) {
          const distance = Math.max(
            ...[road.from, road.to].map(
              (end) =>
                ((end[0] - junction.at[0]) * direction[0] +
                  (end[1] - junction.at[1]) * direction[1]) *
                map.grid,
            ),
          );
          if (!(arm.stopLine > 0 && distance - arm.stopLine > DEFAULT_STOP_OFFSET))
            report('stop-line-range', `${path}.arms[${ai}].stopLine`);
        }
        if (!road || !onRoad(junction.at, road) || !onRoad(add(junction.at, direction), road))
          report('junction-arm-road', `${path}.arms[${ai}].road`);
      }
      if (
        junction.signal &&
        (junction.signal.order.length !== junction.arms.length ||
          junction.signal.order.some((arm) => !junction.arms.some((entry) => entry.id === arm)))
      )
        report('signal-order-arm', `${path}.signal.order`);
    }
    for (const [li, lot] of district.lots.entries()) {
      const path = `${base}.lots[${li}]`;
      const cells = lotCells(lot);
      if (
        cells.some(
          (cell) =>
            district.roads.some((road) => roadCovers(cell, road)) ||
            district.blocks.some((placement) => {
              const block = blockFor(blocks, placement.ref);
              return block?.roads.some((road) =>
                cellsOverlap(blockCell(block, placement, road.cell), cell),
              );
            }),
        )
      )
        report('lot-on-road', path);
      if (
        cells.some((cell) =>
          [...occupied].some((value) => cellsOverlap(value.split(',').map(Number), cell)),
        )
      )
        report('lot-overlap', path);
      cells.forEach((cell) => occupied.add(key(cell)));
      if (lot.kind === 'shop') {
        const direction = vectors[lot.facing];
        const sidewalkCells = district.blocks.flatMap((placement) => {
          const block = blockFor(blocks, placement.ref);
          if (!block) return [];
          return block.sidewalks.map((walk) => {
            const sides = ['north', 'west', 'south', 'east'];
            return {
              cell: blockCell(block, placement, walk.cell),
              side: sides[(sides.indexOf(walk.side) + placement.rotation / 90) % 4],
            };
          });
        });
        if (
          !cells.some(
            (cell) =>
              !cells.some((other) => key(other) === key(add(cell, direction))) &&
              sidewalkCells.some(
                (walk) =>
                  key(walk.cell) === key(add(cell, direction)) &&
                  walk.side === opposite[lot.facing],
              ),
          )
        )
          report('shop-lot-no-sidewalk', path);
      }
      for (const [ci, component] of lot.components.entries())
        if (!registered(config, component) && !pendingFor(map, component))
          report('unregistered', `${path}.components[${ci}]`);
    }
  }
  for (const [di, district] of map.districts.entries()) {
    for (const [bi, placement] of district.blocks.entries()) {
      const block = blockFor(blocks, placement.ref);
      if (!block) continue;
      const cells = (block.lots ?? []).flatMap((lot) =>
        [0, 1].flatMap((x) =>
          [0, 1].map((z) =>
            add(district.origin, blockCell(block, placement, add(lot.cell, [x, z]))),
          ),
        ),
      );
      for (const other of map.districts) {
        for (const [otherIndex, otherPlacement] of other.blocks.entries()) {
          if (other === district && otherIndex === bi) continue;
          const otherBlock = blockFor(blocks, otherPlacement.ref);
          if (!otherBlock) continue;
          const otherRoads = (otherBlock.roads ?? []).map((road) =>
            add(other.origin, blockCell(otherBlock, otherPlacement, road.cell)),
          );
          if (cells.some((cell) => otherRoads.some((road) => cellsOverlap(cell, road))))
            report('lot-on-road', `districts[${di}].blocks[${bi}]`);
          if (map.districts.indexOf(other) > di || (other === district && otherIndex > bi))
            continue;
          const otherLots = (otherBlock.lots ?? []).flatMap((lot) =>
            [0, 1].flatMap((x) =>
              [0, 1].map((z) =>
                add(other.origin, blockCell(otherBlock, otherPlacement, add(lot.cell, [x, z]))),
              ),
            ),
          );
          if (cells.some((cell) => otherLots.some((otherCell) => cellsOverlap(cell, otherCell))))
            report('lot-overlap', `districts[${di}].blocks[${bi}]`);
        }
        const roads = other.roads.map((road) => ({
          ...road,
          from: add(road.from, other.origin),
          to: add(road.to, other.origin),
        }));
        if (cells.some((cell) => roads.some((road) => roadCovers(cell, road))))
          report('lot-on-road', `districts[${di}].blocks[${bi}]`);
      }
    }
    for (const [li, lot] of district.lots.entries()) {
      const cells = lotCells(lot).map((cell) => add(cell, district.origin));
      for (const other of map.districts.filter((entry) => entry !== district)) {
        const otherLots = other.lots.flatMap((entry) =>
          lotCells(entry).map((cell) => add(cell, other.origin)),
        );
        const blockLots = other.blocks.flatMap((placement) => {
          const block = blockFor(blocks, placement.ref);
          return (block?.lots ?? []).flatMap((lot) =>
            [0, 1].flatMap((x) =>
              [0, 1].map((z) =>
                add(other.origin, blockCell(block, placement, add(lot.cell, [x, z]))),
              ),
            ),
          );
        });
        const otherRoads = other.roads.map((road) => ({
          ...road,
          from: add(road.from, other.origin),
          to: add(road.to, other.origin),
        }));
        const blockRoads = other.blocks.flatMap((placement) => {
          const block = blockFor(blocks, placement.ref);
          return (block?.roads ?? []).map((road) =>
            add(other.origin, blockCell(block, placement, road.cell)),
          );
        });
        if (
          cells.some((cell) =>
            [...otherLots, ...blockLots].some((otherCell) => cellsOverlap(cell, otherCell)),
          )
        )
          report('lot-overlap', `districts[${di}].lots[${li}]`);
        if (
          cells.some(
            (cell) =>
              otherRoads.some((road) => roadCovers(cell, road)) ||
              blockRoads.some((road) => cellsOverlap(cell, road)),
          )
        )
          report('lot-on-road', `districts[${di}].lots[${li}]`);
      }
    }
  }
  for (const [pi, pending] of (map.pending ?? []).entries())
    if (registered(config, pending)) report('pending-resolved', `pending[${pi}]`);
  return issues;
}

export function junctionPlanFor(junction) {
  const arms = junction.arms.map((arm) => arm.id);
  return {
    ...junction.signal,
    arms,
    crossings: junction.arms
      .filter((arm) => arm.crossing)
      .map((arm) => ({
        id: arm.id,
        conflictingArms: [arm.id, opposite[arm.id]].filter((id) => arms.includes(id)),
      })),
  };
}

export function cityPlan(map, { blocks }) {
  const placements = [],
    pendingPlacements = [];
  for (const district of map.districts) {
    for (const entry of district.blocks) {
      const block = blockFor(blocks, entry.ref);
      if (!block) continue;
      const angle = (entry.rotation * Math.PI) / 180,
        cos = Math.round(Math.cos(angle)),
        sin = Math.round(Math.sin(angle));
      const centre = scale(
        add(
          district.origin,
          blockCell(block, entry, [(block.cells[0] - 1) / 2, (block.cells[1] - 1) / 2]),
        ),
        map.grid,
      );
      for (const item of streetPlan(block)) {
        const [x, y, z] = item.position;
        placements.push({
          ...item,
          position: [centre[0] + x * cos + z * sin, y, centre[1] - x * sin + z * cos].map(snap),
          yaw: normalizeYaw(item.yaw + angle),
          block: entry.ref,
        });
      }
    }
    const roadCells = new Set(
      [...placements, ...pendingPlacements]
        .filter((item) => item.slot === 'road' || item.slot === 'lane')
        .map((item) => gridKey([item.position[0], item.position[2]], map.grid, item.slot)),
    );
    for (const road of district.roads) {
      const delta = [Math.sign(road.to[0] - road.from[0]), Math.sign(road.to[1] - road.from[1])];
      const count = Math.max(
        Math.abs(road.to[0] - road.from[0]),
        Math.abs(road.to[1] - road.from[1]),
      );
      for (let index = 0; index <= count; index += 1) {
        const cell = add(road.from, scale(delta, index));
        const at = scale(add(district.origin, cell), map.grid);
        const junction = district.junctions.find((item) => key(item.at) === key(cell));
        const slot = road.tier === 'alley' ? 'road' : 'lane';
        const ends = district.roads.filter(
          (candidate) =>
            candidate.tier === 'alley' &&
            (key(candidate.from) === key(cell) || key(candidate.to) === key(cell)),
        );
        const sides = ends.map((candidate) => {
          const end = key(candidate.from) === key(cell) ? candidate.to : candidate.from;
          return Object.keys(vectors).find(
            (side) =>
              vectors[side][0] === Math.sign(end[0] - cell[0]) &&
              vectors[side][1] === Math.sign(end[1] - cell[1]),
          );
        });
        const corner = !junction && sides.length === 2 && sides[0] !== opposite[sides[1]];
        const cornerYaw =
          sides.includes('south') && sides.includes('west')
            ? 0
            : sides.includes('south') && sides.includes('east')
              ? Math.PI / 2
              : sides.includes('north') && sides.includes('east')
                ? Math.PI
                : -Math.PI / 2;
        const variant =
          slot === 'road'
            ? junction
              ? junction.kind === 'cross'
                ? 'd'
                : 'c'
              : corner
                ? 'b'
                : 'a'
            : 'a';
        const missing =
          junction?.kind === 'tee'
            ? Object.keys(vectors).find((side) => !junction.arms.some((arm) => arm.id === side))
            : null;
        const lanes =
          slot === 'road' ? 1 : (road.lanes?.forward ?? 1) + (road.lanes?.backward ?? 0);
        for (let lane = 0; lane < lanes; lane += 1) {
          const offset = (lane - (lanes - 1) / 2) * map.grid;
          const point = [at[0] - delta[1] * offset, at[1] + delta[0] * offset];
          const cellKey = gridKey(point, map.grid, slot);
          if (roadCells.has(cellKey) && (junction || corner) && slot === 'road') {
            for (const collection of [placements, pendingPlacements]) {
              for (let i = collection.length - 1; i >= 0; i -= 1) {
                const item = collection[i];
                if (gridKey([item.position[0], item.position[2]], map.grid, item.slot) === cellKey)
                  collection.splice(i, 1);
              }
            }
            roadCells.delete(cellKey);
          }
          if (roadCells.has(cellKey)) continue;
          const placement = {
            slot,
            part: `${slot}_${variant}`,
            kit: slot === 'road' ? 'street-parts' : 'road-parts',
            position: [point[0], 0, point[1]].map(snap),
            yaw:
              missing && slot === 'road'
                ? YAW[opposite[missing]]
                : corner && slot === 'road'
                  ? cornerYaw
                  : delta[0]
                    ? 0
                    : Math.PI / 2,
          };
          const pending = pendingFor(map, { kit: placement.kit, slot, variant });
          if (pending) pendingPlacements.push({ ...placement, issue: pending.issue });
          else placements.push(placement);
          roadCells.add(cellKey);
        }
      }
    }
    for (const lot of district.lots)
      for (const item of lot.components) {
        const origin = scale(add(district.origin, lot.at), map.grid),
          at = item.at ?? [0, 0];
        const placement = {
          slot: item.slot,
          part: `${item.slot}_${item.variant}`,
          kit: item.kit,
          position: [origin[0] + at[0], 0, origin[1] + at[1]].map(snap),
          yaw: normalizeYaw(YAW[item.facing ?? lot.facing]),
          lot: lot.id,
        };
        const pending = pendingFor(map, item);
        if (pending) pendingPlacements.push({ ...placement, issue: pending.issue });
        else placements.push(placement);
      }
  }
  return { placements, pendingPlacements };
}

export function mapBounds(map, { blocks }) {
  const points = [];
  for (const district of map.districts) {
    const addPoint = (point) => points.push(scale(add(district.origin, point), map.grid));
    for (const road of district.roads) {
      const width = road.tier === 'alley' ? 1 : road.lanes.forward + road.lanes.backward;
      const xHalf = road.from[0] === road.to[0] ? width / 2 : 0.5;
      const zHalf = road.from[1] === road.to[1] ? width / 2 : 0.5;
      addPoint([
        Math.min(road.from[0], road.to[0]) - xHalf,
        Math.min(road.from[1], road.to[1]) - zHalf,
      ]);
      addPoint([
        Math.max(road.from[0], road.to[0]) + xHalf,
        Math.max(road.from[1], road.to[1]) + zHalf,
      ]);
    }
    for (const lot of district.lots) {
      addPoint(add(lot.at, [-0.5, -0.5]));
      addPoint(add(lot.at, [lot.size[0] - 0.5, lot.size[1] - 0.5]));
    }
    for (const entry of district.blocks) {
      const block = blockFor(blocks, entry.ref);
      if (block) {
        const center = blockCell(block, entry, [
          (block.cells[0] - 1) / 2,
          (block.cells[1] - 1) / 2,
        ]);
        const quarter = entry.rotation % 180 !== 0;
        const width = (quarter ? block.cells[1] : block.cells[0]) / 2;
        const depth = (quarter ? block.cells[0] : block.cells[1]) / 2;
        addPoint([center[0] - width, center[1] - depth]);
        addPoint([center[0] + width, center[1] + depth]);
      }
    }
  }
  return {
    minX: Math.min(...points.map((p) => p[0])),
    maxX: Math.max(...points.map((p) => p[0])),
    minZ: Math.min(...points.map((p) => p[1])),
    maxZ: Math.max(...points.map((p) => p[1])),
  };
}

export function stopLinesFor(map, route, plan) {
  const points = route.points;
  const totalLength = points
    .slice(1)
    .reduce(
      (sum, point, index) =>
        sum + Math.hypot(point[0] - points[index][0], point[1] - points[index][1]),
      0,
    );
  let distance = 0;
  const lines = [];
  const passing = new Map();
  const found = new Set();
  for (let i = 1; i < points.length; i += 1) {
    const from = points[i - 1],
      to = points[i],
      length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    for (const district of map.districts)
      for (const junction of district.junctions)
        for (const arm of junction.arms) {
          if (junction.signal === null) continue;
          const source = junction.signal ? junctionPlanFor(junction) : null;
          const samePlan =
            !source ||
            (['green', 'yellow', 'allRed', 'offset'].every(
              (field) => source[field] === plan[field],
            ) &&
              JSON.stringify(source.order) === JSON.stringify(plan.order) &&
              JSON.stringify(source.arms) === JSON.stringify(plan.arms) &&
              JSON.stringify(source.crossings) === JSON.stringify(plan.crossings));
          const junctionPlan = samePlan ? plan : createJunctionPlan(source);
          const direction =
            to[0] > from[0]
              ? 'west'
              : to[0] < from[0]
                ? 'east'
                : to[1] > from[1]
                  ? 'north'
                  : 'south';
          if (arm.id !== direction || !junctionPlan.arms.includes(arm.id)) continue;
          const at = add(
            scale(add(district.origin, junction.at), map.grid),
            scale(vectors[arm.id], arm.stopLine),
          );
          const along =
            ((at[0] - from[0]) * (to[0] - from[0]) + (at[1] - from[1]) * (to[1] - from[1])) /
            length;
          const perpendicular =
            Math.abs(
              (at[0] - from[0]) * (to[1] - from[1]) - (at[1] - from[1]) * (to[0] - from[0]),
            ) / length;
          const center = scale(add(district.origin, junction.at), map.grid);
          const centerAlong =
            ((center[0] - from[0]) * (to[0] - from[0]) +
              (center[1] - from[1]) * (to[1] - from[1])) /
            length;
          const road = district.roads?.find((item) => item.id === arm.road);
          const laneCount =
            road && road.tier !== 'alley' ? road.lanes.forward + road.lanes.backward : 1;
          if (
            perpendicular <= (laneCount * map.grid) / 2 &&
            centerAlong >= 0 &&
            centerAlong <= length
          )
            passing.set(arm, junction.id);
          if (
            perpendicular <= (laneCount * map.grid) / 2 &&
            centerAlong >= 0 &&
            centerAlong <= length &&
            !(
              distance + centerAlong - arm.stopLine > DEFAULT_STOP_OFFSET &&
              distance + centerAlong - arm.stopLine < totalLength
            )
          )
            throw new RangeError(`invalid stop line at junction ${junction.id} arm ${arm.id}`);
          if (
            perpendicular <= (laneCount * map.grid) / 2 &&
            along >= 0 &&
            along <= length &&
            (i === 1 || along > 0)
          ) {
            if (!(distance + along > DEFAULT_STOP_OFFSET && distance + along < totalLength))
              throw new RangeError(`invalid stop line at junction ${junction.id} arm ${arm.id}`);
            lines.push({ distance: distance + along, arm: arm.id, plan: junctionPlan });
            found.add(arm);
          }
        }
    distance += length;
  }
  for (const [arm, id] of passing)
    if (!found.has(arm)) throw new RangeError(`invalid stop line at junction ${id} arm ${arm.id}`);
  return lines;
}
