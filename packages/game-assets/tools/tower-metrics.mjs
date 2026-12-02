export function towerPrimitives(gltf, kit) {
  function visit(index) {
    const node = gltf.nodes[index];
    return [
      ...(node.mesh === undefined
        ? []
        : gltf.meshes[node.mesh].primitives.map((primitive) => ({
            material: gltf.materials[primitive.material].name,
            triangles: gltf.accessors[primitive.indices ?? primitive.attributes.POSITION].count / 3,
          }))),
      ...(node.children ?? []).flatMap(visit),
    ];
  }
  return Object.fromEntries(
    Object.entries(kit.slots).flatMap(([slot, spec]) =>
      spec.variants
        .flatMap((variant) => [`${slot}_${variant}`, `${slot}_${variant}_${spec.lod.suffix}`])
        .map((name) => {
          const index = gltf.nodes.findIndex((node) => node.name === name);
          if (index < 0) throw new Error(`kit has no part ${name}`);
          return [name, visit(index)];
        }),
    ),
  );
}
