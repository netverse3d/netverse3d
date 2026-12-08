import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero_kit import anchor, bake_isolated, finish_hero
from hero_river import (
    build_deck,
    build_pier,
    build_pylon,
    build_quay,
    build_quaystep,
    build_ramp,
    build_water,
)

OUTPUT = sys.argv[sys.argv.index('--') + 1]
COLLISIONS = {
    'quay_a': (('collision_main', (0.0, -1.05, 2.125), (2.0, 0.18, 0.525)),),
    'quaystep_a': (
        ('collision_left', (-1.75, 0.25, 0.90), (0.25, 1.45, 0.90)),
        ('collision_right', (1.75, 0.25, 0.90), (0.25, 1.45, 0.90)),
    ),
    'pier_a': (('collision_main', (0.0, 3.3, 0.45), (3.0, 0.35, 0.45)),),
    'deck_a': (
        ('collision_left', (0.0, -6.60, 1.85), (8.0, 0.04, 0.65)),
        ('collision_main', (0.0, 0.0, 1.85), (8.0, 0.60, 0.65)),
        ('collision_right', (0.0, 6.60, 1.85), (8.0, 0.04, 0.65)),
    ),
    'pylon_a': (('collision_main', (0.0, 0.0, 1.10), (1.20, 0.54, 1.10)),),
    'ramp_a': (
        ('collision_left_0', (-7.0, -6.0375, 0.70), (0.04, 0.04, 0.55)),
        ('collision_left_1', (-3.0, -6.1875, 1.00), (0.04, 0.04, 0.55)),
        ('collision_left_2', (1.0, -6.3375, 1.30), (0.04, 0.04, 0.55)),
        ('collision_left_3', (5.0, -6.4875, 1.60), (0.04, 0.04, 0.55)),
        ('collision_right_0', (-7.0, 6.0375, 0.70), (0.04, 0.04, 0.55)),
        ('collision_right_1', (-3.0, 6.1875, 1.00), (0.04, 0.04, 0.55)),
        ('collision_right_2', (1.0, 6.3375, 1.30), (0.04, 0.04, 0.55)),
        ('collision_right_3', (5.0, 6.4875, 1.60), (0.04, 0.04, 0.55)),
    ),
}


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    collection = scene.collection
    materials = [bpy.data.materials.new(name) for name in ('surface', 'glow', 'display', 'decal', 'legend')]
    for material in materials:
        material.use_nodes = True

    built = {}
    builders = (
        build_water,
        build_quay,
        build_quaystep,
        build_pier,
        build_deck,
        build_pylon,
        build_ramp,
    )
    for builder in builders:
        part = builder()
        ob = finish_hero(part, collection, materials)
        built[part.name] = ob

    for name, boxes in COLLISIONS.items():
        for label, location, scale in boxes:
            anchor(built[name], label, collection, location, scale)

    bake_isolated(
        scene,
        collection,
        built,
        materials[0],
        'river-parts-lightmap',
        0.6,
        ground_for=lambda name: name != 'water_a',
    )

    for ob in bpy.data.objects:
        if ob.type == 'MESH':
            print('PART', ob.name, sum(len(p.vertices) - 2 for p in ob.data.polygons))
    bpy.ops.wm.save_as_mainfile(filepath=OUTPUT, compress=True)


main()
