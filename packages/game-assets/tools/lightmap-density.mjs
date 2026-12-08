import { readAccessor } from './coplanar.mjs';

export const LIGHTMAP_CLASSES = ['small', 'street', 'building', 'backdrop'];
const LIGHTMAP_ATTRIBUTE = 'TEXCOORD_1';
const PNG_SIGNATURE = '89504e470d0a1a0a';
const JPEG_FRAME_MARKERS = new Set([
  0xffc0, 0xffc1, 0xffc2, 0xffc3, 0xffc5, 0xffc6, 0xffc7, 0xffc9, 0xffca, 0xffcb, 0xffcd, 0xffce,
  0xffcf,
]);

export function validateKitLightmap(kit, standard) {
  const errors = [];
  const name = kit.file;
  if (kit.lightmap !== true) {
    if (kit.lightmapClass !== undefined)
      errors.push(`${name} declares lightmapClass without lightmap`);
    return errors;
  }
  if (!LIGHTMAP_CLASSES.includes(kit.lightmapClass)) {
    errors.push(`${name} needs lightmapClass ${LIGHTMAP_CLASSES.join(', ')}`);
    return errors;
  }
  const [low, high] = standard.building;
  if (kit.lightmapClass === 'building') {
    if (
      !Number.isFinite(kit.lightmapTarget) ||
      kit.lightmapTarget < low ||
      kit.lightmapTarget > high
    )
      errors.push(`${name} needs lightmapTarget between ${low} and ${high} px/m`);
  } else if (kit.lightmapTarget !== undefined) {
    errors.push(`${name} declares lightmapTarget but only building kits have one`);
  }
  return errors;
}

export function lightmapDensityTarget(kit, standard) {
  if (kit.lightmapClass === 'street') return standard.street;
  if (kit.lightmapClass === 'building') return kit.lightmapTarget;
  return null;
}

function jpegSize(data) {
  let offset = 2;
  while (offset + 9 < data.length) {
    const marker = data.readUInt16BE(offset);
    if (JPEG_FRAME_MARKERS.has(marker))
      return [data.readUInt16BE(offset + 7), data.readUInt16BE(offset + 5)];
    offset += 2 + data.readUInt16BE(offset + 2);
  }
  return null;
}

export function imagePixelSize(data) {
  if (data.subarray(0, 8).toString('hex') === PNG_SIGNATURE)
    return [data.readUInt32BE(16), data.readUInt32BE(20)];
  if (data.readUInt16BE(0) === 0xffd8) return jpegSize(data);
  return null;
}

export function occlusionImageSize(gltf, bin) {
  const material = (gltf.materials ?? []).find((entry) => entry.occlusionTexture);
  const texture = material && (gltf.textures ?? [])[material.occlusionTexture.index];
  const image = texture && (gltf.images ?? [])[texture.source];
  if (!image || image.bufferView === undefined) return null;
  const view = gltf.bufferViews[image.bufferView];
  const start = view.byteOffset ?? 0;
  return imagePixelSize(bin.subarray(start, start + view.byteLength));
}

function triangleAreas(positions, coords, indices) {
  let surface = 0;
  let uv = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
    const u = positions[b].map((value, axis) => value - positions[a][axis]);
    const v = positions[c].map((value, axis) => value - positions[a][axis]);
    surface +=
      Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) /
      2;
    uv +=
      Math.abs(
        (coords[b][0] - coords[a][0]) * (coords[c][1] - coords[a][1]) -
          (coords[c][0] - coords[a][0]) * (coords[b][1] - coords[a][1]),
      ) / 2;
  }
  return { surface, uv };
}

export function partDensities(gltf, bin, imageSide) {
  return (gltf.nodes ?? []).flatMap((node) => {
    if (node.mesh === undefined) return [];
    let surface = 0;
    let uv = 0;
    for (const primitive of gltf.meshes[node.mesh].primitives) {
      const coordsIndex = primitive.attributes[LIGHTMAP_ATTRIBUTE];
      if (coordsIndex === undefined) continue;
      const positions = readAccessor(gltf, bin, primitive.attributes.POSITION);
      const coords = readAccessor(gltf, bin, coordsIndex);
      const indices =
        primitive.indices === undefined
          ? positions.map((_, index) => index)
          : readAccessor(gltf, bin, primitive.indices);
      const areas = triangleAreas(positions, coords, indices);
      surface += areas.surface;
      uv += areas.uv;
    }
    if (surface <= 0) return [];
    return [{ name: node.name, density: imageSide * Math.sqrt(uv / surface) }];
  });
}

export function checkLightmapDensity(gltf, bin, rule, fail) {
  const size = occlusionImageSize(gltf, bin);
  if (!size) {
    fail('lightmap image size is unreadable');
    return;
  }
  const [width, height] = size;
  if (width > rule.maxSize || height > rule.maxSize)
    fail(`lightmap is ${width} × ${height} px, larger than ${rule.maxSize} px`);
  if (rule.target === null) return;
  const low = rule.target * (1 - rule.tolerance);
  const high = rule.target * (1 + rule.tolerance);
  for (const { name, density } of partDensities(gltf, bin, width)) {
    if (density < low || density > high)
      fail(
        `${name} lightmap density ${density.toFixed(1)} px/m, expected ${rule.target} px/m ±${Math.round(rule.tolerance * 100)}%`,
      );
  }
}
