import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero_city_landmarks import BUNDLED, CRESCENT, build_landmark_parts
from facade_grid import ATLAS
from hero_kit import MATERIAL_ORDER, anchor, bake_isolated, finish_hero

OUTPUT = sys.argv[sys.argv.index('--') + 1]
COLLISIONS = {
    name: ((0, 0, 2.25), (width / 2, depth / 2, 2.25))
    for name, (width, depth) in (
        ('crescent_podium_a', CRESCENT['podium']),
        ('bundled_podium_a', BUNDLED['podium']),
    )
}


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    collection = scene.collection
    materials = [bpy.data.materials.new(name) for name in MATERIAL_ORDER]
    for material in materials:
        material.use_nodes = True
    ATLAS.columns, ATLAS.rows, ATLAS.tile = 4, 2, 256
    ATLAS.image_name = 'facade-index-atlas-landmark'
    parts = build_landmark_parts()
    ATLAS.attach(materials[MATERIAL_ORDER.index('decal')])
    built = {part.name: finish_hero(part, collection, materials) for part in parts}
    for name, (location, scale) in COLLISIONS.items():
        anchor(built[name], 'collision_main', collection, location, scale)
    bake_isolated(scene, collection, built, materials[0], 'landmark-parts-lightmap', 1.2,
                  ground_for=lambda name: name in COLLISIONS)
    bpy.ops.wm.save_as_mainfile(filepath=OUTPUT, compress=True)


main()
