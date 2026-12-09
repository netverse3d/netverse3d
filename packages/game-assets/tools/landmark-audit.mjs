import { partTriangles, readAccessor } from './coplanar.mjs';
import { isLfsPointer, readGlb, readGlbBinary } from './lib.mjs';

const EPSILON = 1e-4;
const extrema = (points, axis) => [
  Math.min(...points.map((point) => point[axis])),
  Math.max(...points.map((point) => point[axis])),
];
const span = (points, axis) => {
  const [min, max] = extrema(points, axis);
  return max - min;
};
const distinct = (values) =>
  [...new Set(values.map((value) => Math.round(value * 1000) / 1000))].sort((a, b) => a - b);

function sectionAbove(triangles, height) {
  const points = [];
  for (const triangle of triangles) {
    if (Math.max(...triangle.map((point) => point[1])) <= height + EPSILON) continue;
    for (let index = 0; index < 3; index += 1) {
      const a = triangle[index];
      const b = triangle[(index + 1) % 3];
      if (Math.abs(a[1] - height) < EPSILON) points.push(a);
      if ((a[1] - height) * (b[1] - height) >= 0) continue;
      const ratio = (height - a[1]) / (b[1] - a[1]);
      points.push(a.map((value, axis) => value + (b[axis] - value) * ratio));
    }
  }
  return points;
}

function measurePart(gltf, binary, dimensions, name, suffix) {
  const part = `${name}_shaft_a${suffix}`;
  const triangles = partTriangles(gltf, binary, part);
  if (!triangles.length) throw new Error(`Missing landmark geometry: ${part}`);
  const points = triangles.flat();
  const peak = extrema(points, 1)[1];
  const node = gltf.nodes.find((item) => item.name === part);
  const decal = gltf.meshes[node.mesh].primitives.filter(
    (primitive) => gltf.materials[primitive.material].name === 'decal',
  );
  if (!decal.length) throw new Error(`Missing landmark facade: ${part}`);
  const facadePoints = decal.flatMap((primitive) =>
    readAccessor(gltf, binary, primitive.attributes.POSITION),
  );
  const bounds = (axis) => extrema(facadePoints, axis);
  const flat = triangles.filter((triangle) =>
    triangle.every((point) => point[1] === triangle[0][1]),
  );
  const levels = distinct(flat.map((triangle) => triangle[0][1]));
  const base = dimensions.shaftBase;
  const spec = dimensions[name];
  const result = {
    architecturalHeight: peak + base,
    occupiedHeight: bounds(1)[1] + base,
    floors: spec.floors,
    floorPitch: (spec.occupiedHeight - base) / spec.floors,
  };
  if (name === 'bundled') {
    const crown = levels.at(-2);
    const area = ([a, b, c]) =>
      Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2;
    const largestCap = Math.max(...flat.map(area));
    const roofs = flat.filter(
      (triangle) =>
        triangle[0][1] > EPSILON &&
        triangle[0][1] <= crown + EPSILON &&
        area(triangle) >= largestCap / 2,
    );
    const grid = distinct(roofs.flat().map((point) => point[0]));
    const gaps = grid.slice(1).map((value, index) => value - grid[index]);
    const interior = gaps.slice(1, -1);
    Object.assign(result, {
      footprintWidth: span(points, 0),
      footprintDepth: span(points, 2),
      designCrownHeight: crown + base,
      interiorGridPitch: interior,
      edgeBayWidths: [gaps[0], gaps.at(-1)],
      setbackHeights: distinct(roofs.map((triangle) => triangle[0][1] + base)),
      spireGeometry: spec.spire.map(([height]) => {
        const section =
          Math.abs(height - base - peak) < EPSILON
            ? points.filter((point) => Math.abs(point[1] - peak) < EPSILON)
            : sectionAbove(
                triangles.filter((triangle) =>
                  triangle.some((point) => point[1] > crown + EPSILON),
                ),
                height - base,
              );
        if (!section.length) return { height, width: null, depth: null, centre: null };
        const [minX, maxX] = extrema(section, 0);
        const [minZ, maxZ] = extrema(section, 2);
        return {
          height,
          width: maxX - minX,
          depth: maxZ - minZ,
          centre: [(minX + maxX) / 2, (minZ + maxZ) / 2],
        };
      }),
    });
  } else {
    const deckTop = levels.at(-1);
    const deckBottom = levels.at(-2);
    const deck = flat.filter((triangle) => Math.abs(triangle[0][1] - deckTop) < EPSILON).flat();
    const body = sectionAbove(triangles, deckTop);
    Object.assign(result, {
      helipadHeight: deckTop + base,
      helipadDiameterX: span(deck, 0),
      helipadDiameterZ: span(deck, 2),
      helipadProjection: extrema(deck, 0)[1] - extrema(body, 0)[1],
      helipadEnvelopeDepth: deckTop - deckBottom,
      bodyProfile: spec.profile.map(([height]) => {
        const section = sectionAbove(triangles, height - base);
        if (!section.length) return { height, width: null, depth: null };
        return { height, width: span(section, 0), depth: span(section, 2) };
      }),
      roofSlope: spec.roofSlope * 2,
    });
  }
  return result;
}

export function compareMeasurement(actual, reference, maxErrorPercent) {
  if (maxErrorPercent !== 5) throw new RangeError('ADR-0044 requires a 5 percent limit');
  if (reference.evidence === 'unverified' || reference.evidence === 'not-comparable') {
    if (!reference.reason?.trim())
      throw new TypeError(`Missing evidence limitation: ${reference.id}`);
    return { status: 'unverified', errorPercent: null };
  }
  if (reference.evidence === 'not-applicable') {
    if (!reference.reason?.trim())
      throw new TypeError(`Missing not-applicable reason: ${reference.id}`);
    if (!reference.decidedIn?.startsWith('https://'))
      throw new TypeError(`Missing not-applicable decision: ${reference.id}`);
    return { status: 'not-applicable', errorPercent: null };
  }
  if (!['published-number', 'dimensioned-design'].includes(reference.evidence))
    throw new TypeError(`Unknown evidence type: ${reference.id}`);
  const samples = Array.isArray(actual) ? actual : [actual];
  if (
    !Number.isFinite(reference.expected) ||
    reference.expected <= 0 ||
    samples.length === 0 ||
    samples.some((value) => !Number.isFinite(value) || value <= 0)
  ) {
    throw new TypeError(`Invalid measurement: ${reference.id}`);
  }
  const errorPercent = Math.max(
    ...samples.map((value) => (Math.abs(value - reference.expected) / reference.expected) * 100),
  );
  return { status: errorPercent <= maxErrorPercent ? 'pass' : 'fail', errorPercent };
}

export function auditLandmarks(content, dimensions, references) {
  if (isLfsPointer(content))
    throw new Error('Download the landmark GLB with Git LFS before measuring');
  if (references.maxErrorPercent !== 5) throw new RangeError('ADR-0044 requires a 5 percent limit');
  if (!Array.isArray(references.measurements) || references.measurements.length === 0)
    throw new TypeError('Incomplete reference coverage');
  const gltf = readGlb(content);
  const binary = readGlbBinary(content);
  const measurements = [];
  for (const suffix of ['', '_low']) {
    const models = Object.fromEntries(
      ['bundled', 'crescent'].map((name) => [
        name,
        measurePart(gltf, binary, dimensions, name, suffix),
      ]),
    );
    const expected = Object.entries(models).flatMap(([name, metrics]) =>
      Object.keys(metrics).map((metric) => `${name}.${metric}`),
    );
    const covered = new Set(references.measurements.map((row) => row.id));
    if (
      covered.size !== references.measurements.length ||
      covered.size !== expected.length ||
      expected.some((id) => !covered.has(id))
    )
      throw new TypeError('Incomplete reference coverage');
    for (const reference of references.measurements) {
      if (reference.id !== `${reference.landmark}.${reference.metric}`)
        throw new TypeError(`Invalid reference identifier: ${reference.id}`);
      const source = references.sources[reference.source];
      if (!source?.url?.startsWith('https://') || !reference.locator)
        throw new TypeError(`Missing source: ${reference.id}`);
      const actual = models[reference.landmark][reference.metric];
      if (actual === undefined) throw new TypeError(`Unknown metric: ${reference.id}`);
      measurements.push({
        ...reference,
        level: suffix ? 'far' : 'near',
        actual,
        ...compareMeasurement(actual, reference, references.maxErrorPercent),
        sourceUrl: source.url,
      });
    }
  }
  const count = (status) => measurements.filter((row) => row.status === status).length;
  return {
    maxErrorPercent: references.maxErrorPercent,
    complete: count('unverified') === 0 && count('fail') === 0,
    passed: count('pass'),
    failed: count('fail'),
    unverified: count('unverified'),
    notApplicable: count('not-applicable'),
    measurements,
  };
}
