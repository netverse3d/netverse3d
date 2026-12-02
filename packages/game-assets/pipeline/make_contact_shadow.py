import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero_kit import HeroPart, MATERIAL_ORDER, finish_hero


def main():
    output = sys.argv[sys.argv.index('--') + 1]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.scene.unit_settings.system = 'METRIC'
    materials = [bpy.data.materials.new(name) for name in MATERIAL_ORDER]
    for material in materials:
        material.use_nodes = True
    part = HeroPart('contact_shadow_a')
    part.image_rect([(-0.5, -0.5, 0), (0.5, -0.5, 0), (0.5, 0.5, 0), (-0.5, 0.5, 0)], 'decal', (0, 0, 1, 1))
    finish_hero(part, bpy.context.scene.collection, materials)
    bpy.ops.wm.save_as_mainfile(filepath=output, compress=True)


main()
