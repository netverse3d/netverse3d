import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facade_grid import ATLAS, facade_grid
from facade_layout import FACADE_EXAMPLES, check_distinct_examples
from hero_kit import HeroPart, MATERIAL_ORDER, anchor, bake_isolated, finish_hero
from hero_towers import build_tower_parts
from hero_tower_housing import build_housing_parts


def facade_examples():
    check_distinct_examples(FACADE_EXAMPLES)
    parts = []
    for low in (False, True):
        for example in FACADE_EXAMPLES:
            options = {key: value for key, value in example.items() if key != 'variant'}
            part = HeroPart('tower_facade_' + example['variant'] + ('_low' if low else ''))
            facade_grid(part, 4, 8, 3, 4, origin=(0, 0, 0), low=low, **options)
            parts.append(part)
    return parts


MODULE = 4.0


def tower_tiling(name):
    if name.startswith('tower_facade_'):
        return []
    offsets = [(-MODULE, 0.0, 0.0), (MODULE, 0.0, 0.0)]
    if not any(word in name for word in ('shop', 'lobby', 'podium', 'garage')):
        offsets.append((0.0, 0.0, -MODULE))
    if not any(word in name for word in ('roof', 'terrace')):
        offsets.append((0.0, 0.0, MODULE))
    return offsets


def main():
    output = sys.argv[sys.argv.index('--') + 1]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    materials = [bpy.data.materials.new(name) for name in MATERIAL_ORDER]
    for material in materials:
        material.use_nodes = True
    built = {part.name: finish_hero(part, scene.collection, materials)
             for part in (*build_tower_parts(), *build_housing_parts(), *facade_examples())}
    for name, ob in built.items():
        height = 8 if name.startswith('tower_facade_') else 1.1 if 'terrace' in name else 4
        anchor(ob, 'collision_main', scene.collection, (0, 0, height / 2), (2, 2, height / 2))
    ATLAS.attach(materials[MATERIAL_ORDER.index('decal')])
    bake_isolated(scene, scene.collection, built, materials[0], 'tower-parts-lightmap', 0.5,
                  ground_for=lambda name: 'shop' in name or 'lobby' in name, tiling=tower_tiling)
    bpy.ops.wm.save_as_mainfile(filepath=output, compress=True)


main()
