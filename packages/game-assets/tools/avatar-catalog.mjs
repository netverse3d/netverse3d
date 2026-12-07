import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const AVATAR_SLOTS = ['hair', 'upper', 'lower', 'footwear', 'accessory'];

export function loadAvatarCatalog(root, config) {
  return JSON.parse(readFileSync(join(root, config.character.wardrobe.catalog), 'utf8'));
}

export function avatarCatalogIssues(catalog, config) {
  const issues = [];
  if (catalog.version !== 1) issues.push('Unsupported avatar catalog version');
  if (catalog.rig !== config.rig) issues.push('Avatar catalog must use the shared rig');
  if (catalog.model !== config.character.wardrobe.file)
    issues.push('Avatar model is not registered');
  if (catalog.source !== config.character.wardrobe.source)
    issues.push('Avatar source is not registered');
  if (catalog.animationModel !== config.character.file)
    issues.push('Avatar animations must use the shared model');
  const colors = new Set();
  for (const color of catalog.colors ?? []) {
    if (!color.id || colors.has(color.id) || !/^#[0-9a-f]{6}$/i.test(color.hex))
      issues.push(`Invalid avatar color ${color.id}`);
    colors.add(color.id);
  }
  const ids = new Set();
  const meshes = new Set();
  for (const item of catalog.items ?? []) {
    if (ids.has(item.id) || !item.id || !AVATAR_SLOTS.includes(item.slot))
      issues.push(`Invalid avatar item ${item.id}`);
    if (meshes.has(item.mesh) || !item.mesh) issues.push(`Duplicate avatar mesh ${item.mesh}`);
    if (item.source !== catalog.source || item.rig !== catalog.rig)
      issues.push(`Avatar item ${item.id} has incompatible source or rig`);
    if (!config.character.meshes[item.budgetSource]?.maxTriangles)
      issues.push(`Avatar item ${item.id} has no existing budget source`);
    if (
      !item.colorMaterials?.length ||
      !item.colors?.length ||
      item.colors.some((id) => !colors.has(id))
    )
      issues.push(`Avatar item ${item.id} has invalid color bindings`);
    if (!item.preview || !item.sourceInputs?.length || item.status !== 'available')
      issues.push(`Avatar item ${item.id} is missing inventory evidence`);
    if (
      !Array.isArray(item.coveredSlots) ||
      item.coveredSlots.some((slot) => slot !== 'hair') ||
      (item.slot !== 'accessory' && item.coveredSlots.length)
    )
      issues.push(`Avatar item ${item.id} has incompatible covered slots`);
    ids.add(item.id);
    meshes.add(item.mesh);
  }
  if (
    Object.keys(catalog.slots ?? {})
      .sort()
      .join() !== [...AVATAR_SLOTS].sort().join()
  )
    issues.push('Avatar catalog must define exactly five slots');
  for (const slot of AVATAR_SLOTS) {
    if (catalog.items?.filter((item) => item.slot === slot).length !== 5)
      issues.push(`Avatar slot ${slot} must contain five items`);
    if (catalog.slots?.[slot]?.none !== null) issues.push(`Avatar slot ${slot} must support none`);
    const expected = ['upper', 'lower', 'footwear'].includes(slot) ? `base_${slot}` : null;
    if (catalog.slots?.[slot]?.base !== expected)
      issues.push(`Avatar slot ${slot} has an invalid base layer`);
    if (expected && catalog.base?.[slot] !== expected)
      issues.push(`Avatar slot ${slot} is missing its base mesh`);
  }
  if (catalog.base?.skin !== 'base_skin' || !config.character.meshes[catalog.base?.budgetSource])
    issues.push('Avatar catalog is missing the shared base body');
  return issues;
}

export function avatarMeshLimits(catalog, config) {
  const bodyLimit = config.character.meshes[catalog.base.budgetSource].maxTriangles;
  return Object.fromEntries([
    ...['skin', 'upper', 'lower', 'footwear'].map((slot) => [catalog.base[slot], bodyLimit]),
    ...catalog.items.map((item) => [
      item.mesh,
      config.character.meshes[item.budgetSource].maxTriangles,
    ]),
  ]);
}

export function avatarGeometryIssues(catalog, config, gltf) {
  const issues = [];
  const nodeFor = (name) =>
    gltf.nodes?.find((node) => node.name === name && node.mesh !== undefined);
  const triangles = (name) => {
    const node = nodeFor(name);
    return node
      ? gltf.meshes[node.mesh].primitives.reduce(
          (total, primitive) =>
            total + gltf.accessors[primitive.indices ?? primitive.attributes.POSITION].count / 3,
          0,
        )
      : 0;
  };
  const body =
    triangles(catalog.base.skin) +
    ['upper', 'lower', 'footwear'].reduce(
      (total, slot) =>
        total +
        Math.max(
          triangles(catalog.base[slot]),
          ...catalog.items.filter((item) => item.slot === slot).map((item) => triangles(item.mesh)),
        ),
      0,
    );
  const limit = config.character.meshes[catalog.base.budgetSource].maxTriangles;
  if (body > limit) issues.push(`Avatar body combination has ${body} triangles, limit ${limit}`);
  for (const item of catalog.items) {
    const node = nodeFor(item.mesh);
    if (!node) continue;
    const materials = gltf.meshes[node.mesh].primitives.map(
      (primitive) => gltf.materials[primitive.material]?.name,
    );
    for (const name of item.colorMaterials)
      if (!materials.includes(name))
        issues.push(`Avatar item ${item.id} cannot recolor material ${name}`);
  }
  return issues;
}

export function avatarSelectionIssues(catalog, selection) {
  if (!selection || selection.version !== catalog.version)
    return ['Unsupported avatar selection version'];
  if (
    Object.keys(selection).sort().join() !== 'items,version' ||
    !selection.items ||
    Array.isArray(selection.items)
  )
    return ['Avatar selection must contain one item per slot'];
  if (Object.keys(selection.items).sort().join() !== [...AVATAR_SLOTS].sort().join())
    return ['Avatar selection must contain exactly five slots'];
  const issues = [];
  for (const slot of AVATAR_SLOTS) {
    const value = selection.items[slot];
    if (!value || Array.isArray(value) || Object.keys(value).sort().join() !== 'color,id') {
      issues.push(`Invalid avatar selection for ${slot}`);
      continue;
    }
    if (value.id === null) {
      if (value.color !== null) issues.push(`Empty avatar slot ${slot} cannot have a color`);
      continue;
    }
    const item = catalog.items.find((entry) => entry.id === value.id && entry.slot === slot);
    if (!item || !item.colors.includes(value.color))
      issues.push(`Invalid avatar item or color for ${slot}`);
  }
  return issues;
}
