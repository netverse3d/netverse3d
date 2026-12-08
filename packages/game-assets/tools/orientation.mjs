import { readAccessor } from './coplanar.mjs';

const WELD = 1e-5;
const FLAT_THICKNESS = 1e-4;
const RAY = [0.5773, 0.5774, 0.5776];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function rayHits(origin, [a, b, c]) {
  const e1 = sub(b, a);
  const e2 = sub(c, a);
  const p = cross(RAY, e2);
  const det = dot(e1, p);
  if (Math.abs(det) < 1e-12) return false;
  const t0 = sub(origin, a);
  const u = dot(t0, p) / det;
  if (u < 0 || u > 1) return false;
  const q = cross(t0, e1);
  const v = dot(RAY, q) / det;
  if (v < 0 || u + v > 1) return false;
  return dot(e2, q) / det > 1e-9;
}

function containsPoint(faces, point) {
  return faces.filter((face) => rayHits(point, face)).length % 2 === 1;
}

function meshTriangles(gltf, bin, mesh) {
  const triangles = [];
  const hasData = (index) => index !== undefined && gltf.accessors[index]?.bufferView !== undefined;
  for (const primitive of mesh.primitives) {
    if ((primitive.mode ?? 4) !== 4 || !hasData(primitive.attributes.POSITION)) continue;
    if (primitive.indices !== undefined && !hasData(primitive.indices)) continue;
    const positions = readAccessor(gltf, bin, primitive.attributes.POSITION);
    const indices =
      primitive.indices === undefined
        ? positions.map((_, index) => index)
        : readAccessor(gltf, bin, primitive.indices);
    for (let i = 0; i + 2 < indices.length; i += 3) {
      triangles.push([positions[indices[i]], positions[indices[i + 1]], positions[indices[i + 2]]]);
    }
  }
  return triangles;
}

export function shellOrientation(triangles) {
  const ids = new Map();
  const vertexId = (point) => {
    const key = point.map((value) => Math.round(value / WELD)).join(',');
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key);
  };
  const edges = new Map();
  const faces = [];
  for (const triangle of triangles) {
    const [a, b, c] = triangle.map(vertexId);
    const area = Math.hypot(...cross(sub(triangle[1], triangle[0]), sub(triangle[2], triangle[0])));
    if (a === b || b === c || a === c || area < 1e-12) continue;
    const face = faces.length;
    faces.push(triangle);
    for (const [from, to] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = from < to ? `${from}:${to}` : `${to}:${from}`;
      if (!edges.has(key)) edges.set(key, []);
      edges.get(key).push({ face, forward: from < to });
    }
  }
  const parent = faces.map((_, index) => index);
  const find = (index) => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]];
      index = parent[index];
    }
    return index;
  };
  let flipped = 0;
  const openFaces = new Set();
  for (const uses of edges.values()) {
    if (uses.length !== 2) {
      for (const use of uses) openFaces.add(use.face);
      continue;
    }
    parent[find(uses[1].face)] = find(uses[0].face);
    if (uses[0].forward === uses[1].forward) {
      flipped += 1;
      openFaces.add(uses[0].face);
      openFaces.add(uses[1].face);
    }
  }
  const shells = new Map();
  faces.forEach((_, index) => {
    const root = find(index);
    if (!shells.has(root)) shells.set(root, { faces: [], closed: true });
    shells.get(root).faces.push(faces[index]);
    if (openFaces.has(index)) shells.get(root).closed = false;
  });
  const closed = [...shells.values()]
    .filter((shell) => shell.closed)
    .map((shell) => {
      let volume = 0;
      let area = 0;
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (const [a, b, c] of shell.faces) {
        volume += dot(a, cross(b, c)) / 6;
        area += Math.hypot(...cross(sub(b, a), sub(c, a))) / 2;
        for (const point of [a, b, c]) {
          for (let k = 0; k < 3; k += 1) {
            lo[k] = Math.min(lo[k], point[k]);
            hi[k] = Math.max(hi[k], point[k]);
          }
        }
      }
      return { ...shell, volume, area, lo, hi };
    });
  const inBox = (outer, inner) =>
    [0, 1, 2].every((k) => outer.lo[k] <= inner.lo[k] && outer.hi[k] >= inner.hi[k]);
  const encloses = (outer, inner) =>
    outer.volume > -inner.volume &&
    inBox(outer, inner) &&
    containsPoint(outer.faces, inner.faces[0][0]);
  const insideOut = closed.filter(
    (shell) =>
      shell.volume < 0 &&
      (2 * -shell.volume) / shell.area >= FLAT_THICKNESS &&
      !closed.some((other) => other.volume > 0 && encloses(other, shell)),
  );
  return { flipped, insideOut };
}

export function checkOrientation(gltf, bin, parts) {
  const errors = [];
  const names = new Set(parts);
  for (const node of gltf.nodes ?? []) {
    if (node.mesh === undefined || !names.has(node.name)) continue;
    const { flipped, insideOut } = shellOrientation(
      meshTriangles(gltf, bin, gltf.meshes[node.mesh]),
    );
    if (flipped) {
      errors.push(
        `${node.name}: ${flipped} edges are shared by faces wound the same way (flipped faces)`,
      );
    }
    for (const shell of insideOut) {
      errors.push(
        `${node.name}: closed shell of ${shell.faces.length} triangles is inside-out (volume ${shell.volume.toPrecision(3)} m³)`,
      );
    }
  }
  return errors;
}
