import { STREET_CELL, sidewalkPlacements } from './street-look.mjs';
import { hashSeed } from './weather.mjs';
import { canCross } from './signal-phases.mjs';
import { sidewalkHeight } from './sidewalk-crossings.mjs';

const LANE_OFFSET = 0.28;
const BOT_CLEARANCE = 0.52;
const PLAYER_CLEARANCE = 0.85;
const WALK_SPEED = 1.2;

function sidewalkRoutes(block, crossings) {
  const lines = new Map();
  for (const {
    position: [x, , z],
    yaw,
  } of sidewalkPlacements(block)) {
    const horizontal = Math.abs(Math.cos(yaw)) > 0.5;
    const [along, across] = horizontal ? [x, z] : [z, x];
    const key = `${horizontal}:${across}`;
    if (!lines.has(key)) lines.set(key, { horizontal, across, centres: new Set() });
    lines.get(key).centres.add(along);
  }
  const routes = [];
  for (const { horizontal, across, centres } of lines.values()) {
    const sorted = [...centres].sort((a, b) => a - b);
    let start = 0;
    for (let end = 1; end <= sorted.length; end += 1) {
      if (sorted[end] === sorted[end - 1] + STREET_CELL) continue;
      const stops = sorted.slice(start, end);
      const turn = STREET_CELL / 2 - LANE_OFFSET;
      const ends = [stops[0] - turn, stops.at(-1) + turn];
      const lane = (along, offset) =>
        horizontal ? [along, across + offset] : [across + offset, along];
      const points = [
        lane(ends[0], -LANE_OFFSET),
        ...stops.map((along) => lane(along, -LANE_OFFSET)),
        lane(ends[1], -LANE_OFFSET),
        lane(ends[1], LANE_OFFSET),
        ...[...stops].reverse().map((along) => lane(along, LANE_OFFSET)),
        lane(ends[0], LANE_OFFSET),
      ];
      const gates = new Map();
      const axis = horizontal ? 0 : 1;
      for (const crossing of crossings) {
        const curb = crossing.curbs.find((point) => Math.abs(point[1 - axis] - across) < 0.01);
        if (!curb || curb[axis] - LANE_OFFSET <= ends[0] || curb[axis] + LANE_OFFSET >= ends[1])
          continue;
        const other = crossing.curbs.find((point) => point !== curb);
        if (curb[axis] !== other[axis]) continue;
        const side = Math.sign(other[1 - axis] - across);
        const offset = side * LANE_OFFSET;
        const along = curb[axis];
        const near = across + offset;
        const far = other[1 - axis] - offset;
        const farTurn = other[1 - axis] + offset;
        const make = (along, across) => (horizontal ? [along, across] : [across, along]);
        const forward = side === 1 ? -1 : 1;
        const entry = along - forward * LANE_OFFSET;
        const exit = along + forward * LANE_OFFSET;
        const index = points.findIndex((point, index) => {
          const next = points[(index + 1) % points.length];
          return (
            Math.abs(point[1 - axis] - near) < 0.01 &&
            Math.abs(next[1 - axis] - near) < 0.01 &&
            (entry - point[axis]) * forward >= 0 &&
            (next[axis] - entry) * forward >= 0
          );
        });
        if (index < 0) continue;
        let remove = 0;
        while ((points[index + 1 + remove][axis] - exit) * forward < 0) remove += 1;
        const excursion = [
          make(entry, near),
          make(entry, far),
          make(entry, farTurn),
          make(exit, farTurn),
          make(exit, far),
          make(exit, near),
        ];
        points.splice(index + 1, remove, ...excursion);
        gates.set(excursion[0], { target: excursion[1], crossing });
        gates.set(excursion[4], { target: excursion[5], crossing });
      }
      routes.push({
        count: Math.ceil(stops.length / 2),
        points,
        gates,
        spawnPoints: points.filter(
          (point) => Math.abs(point[1 - axis] - across) <= LANE_OFFSET + 1e-6,
        ),
        stops: new Set(stops),
        axis: horizontal ? 0 : 1,
      });
      start = end;
    }
  }
  return routes;
}

function canAdvance(bot, x, z, other, clearance) {
  const distance = Math.hypot(x - other.x, z - other.z);
  return distance >= clearance || distance > Math.hypot(bot.x - other.x, bot.z - other.z);
}

function blocksCrossing(player, start, target) {
  const x = Math.max(
    Math.min(start[0], target[0]),
    Math.min(Math.max(start[0], target[0]), player.x),
  );
  const z = Math.max(
    Math.min(start[1], target[1]),
    Math.min(Math.max(start[1], target[1]), player.z),
  );
  return Math.hypot(player.x - x, player.z - z) < PLAYER_CLEARANCE;
}

export function createSidewalkBots(block, { crossings = [], plan = null } = {}) {
  if (crossings.some(({ id }) => !plan?.crossings.some((item) => item.id === id))) {
    throw new RangeError('Crossing is not registered in the junction plan');
  }
  const bots = sidewalkRoutes(block, crossings).flatMap((route) =>
    Array.from({ length: route.count }, (_, index) => {
      const current = route.points.indexOf(
        route.spawnPoints[Math.floor((index * route.spawnPoints.length) / route.count)],
      );
      const [x, z] = route.points[current];
      const target = (current + 1) % route.points.length;
      const [nextX, nextZ] = route.points[target];
      return {
        route,
        start: current,
        target,
        direction: 1,
        blocked: 0,
        crossing: null,
        speed: WALK_SPEED * (0.85 + hashSeed(block.id, current) * 0.3),
        arrivals: 0,
        pause: 0,
        pose: {
          x,
          y: sidewalkHeight(x, z, crossings),
          z,
          yaw: Math.atan2(nextX - x, nextZ - z),
          walking: false,
          crossing: null,
        },
      };
    }),
  );
  const poses = bots.map(({ pose }) => pose);

  function tick(delta, player, time) {
    for (const [index, bot] of bots.entries()) {
      const { pose, route } = bot;
      pose.walking = false;
      if (bot.pause > 0) {
        bot.pause = Math.max(0, bot.pause - delta);
        continue;
      }
      const target = route.points[bot.target];
      const start = route.points[bot.start];
      const gate =
        route.gates.get(start)?.target === target
          ? route.gates.get(start)
          : route.gates.get(target)?.target === start
            ? route.gates.get(target)
            : null;
      const exitBlocked = gate && !bot.crossing && player && blocksCrossing(player, start, target);
      if (gate && !bot.crossing && !exitBlocked && !canCross(plan, gate.crossing.id, time))
        continue;
      const dx = target[0] - pose.x;
      const dz = target[1] - pose.z;
      const distance = Math.hypot(dx, dz);
      const travel = Math.min(distance, bot.speed * delta);
      const x = travel === distance ? target[0] : pose.x + (dx * travel) / distance;
      const z = travel === distance ? target[1] : pose.z + (dz * travel) / distance;
      if (
        exitBlocked ||
        (player && !canAdvance(pose, x, z, player, PLAYER_CLEARANCE)) ||
        poses.some((other) => other !== pose && !canAdvance(pose, x, z, other, BOT_CLEARANCE))
      ) {
        bot.blocked += delta;
        if (!bot.crossing && bot.blocked >= 1.5 + index * 0.3) {
          bot.direction *= -1;
          if (Math.hypot(pose.x - start[0], pose.z - start[1]) < 1e-6) {
            bot.target = (bot.start + bot.direction + route.points.length) % route.points.length;
          } else {
            [bot.start, bot.target] = [bot.target, bot.start];
          }
          bot.blocked = 0;
        }
        continue;
      }
      bot.blocked = 0;
      if (gate) bot.crossing = gate.crossing.id;
      if (travel > 0) pose.yaw = Math.atan2(dx, dz);
      Object.assign(pose, {
        x,
        y: sidewalkHeight(x, z, crossings),
        z,
        walking: travel > 0,
        crossing: bot.crossing,
      });
      if (travel < distance) continue;
      bot.start = bot.target;
      bot.target = (bot.target + bot.direction + route.points.length) % route.points.length;
      bot.crossing = null;
      pose.crossing = null;
      if (!route.stops.has(target[route.axis])) continue;
      const roll = hashSeed(`${block.id}:${index}`, bot.arrivals++);
      if (roll < 0.55) bot.pause = 0.35 + roll * 2.5;
    }
  }

  return {
    poses,
    update(delta, player = null, time = 0) {
      const duration = Math.max(0, Math.min(delta, 0.25));
      for (let remaining = duration; remaining > 1e-9; remaining -= 0.05) {
        tick(Math.min(remaining, 0.05), player, time - remaining + Math.min(remaining, 0.05));
      }
    },
  };
}
