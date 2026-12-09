export interface PickRay {
  origin: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
}

export interface UprightBody {
  radius: number;
  height: number;
}

const EPSILON = 1e-9;

function enters(ray: PickRay, x: number, z: number, body: UprightBody): number | null {
  const { origin, direction } = ray;
  const px = origin.x - x;
  const pz = origin.z - z;
  const heightAt = (t: number) => origin.y + t * direction.y;
  const within = (t: number) => {
    const dx = px + t * direction.x;
    const dz = pz + t * direction.z;
    return dx * dx + dz * dz <= body.radius * body.radius + EPSILON;
  };
  const hits: number[] = [];
  const a = direction.x * direction.x + direction.z * direction.z;
  if (a > EPSILON) {
    const b = 2 * (px * direction.x + pz * direction.z);
    const c = px * px + pz * pz - body.radius * body.radius;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const root = Math.sqrt(disc);
      for (const t of [(-b - root) / (2 * a), (-b + root) / (2 * a)]) {
        const y = heightAt(t);
        if (y >= 0 && y <= body.height) hits.push(t);
      }
    }
  }
  if (Math.abs(direction.y) > EPSILON) {
    for (const cap of [0, body.height]) {
      const t = (cap - origin.y) / direction.y;
      if (within(t)) hits.push(t);
    }
  }
  const ahead = hits.filter((t) => t >= 0);
  return ahead.length > 0 ? Math.min(...ahead) : null;
}

export function pickUpright(
  ray: PickRay,
  people: Iterable<{ playerId: string; x: number; z: number }>,
  body: UprightBody,
): string | null {
  let nearest: { playerId: string; distance: number } | null = null;
  for (const person of people) {
    const distance = enters(ray, person.x, person.z, body);
    if (distance !== null && (!nearest || distance < nearest.distance)) {
      nearest = { playerId: person.playerId, distance };
    }
  }
  return nearest?.playerId ?? null;
}
