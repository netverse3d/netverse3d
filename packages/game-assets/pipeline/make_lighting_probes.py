import os
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero_kit import HeroPart, MATERIAL_ORDER, finish_hero
from hero_solid import rbox


def main():
    output = sys.argv[sys.argv.index('--') + 1]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.scene.unit_settings.system = 'METRIC'
    materials = [bpy.data.materials.new(name) for name in MATERIAL_ORDER]
    for material in materials:
        material.use_nodes = True
    for name in ('probe_gray_a', 'probe_chrome_a'):
        part = HeroPart(name)
        bmesh.ops.create_uvsphere(part.bm, u_segments=24, v_segments=16, radius=0.35)
        for vertex in part.bm.verts:
            vertex.co.z += 0.35
        part._tag(list(part.bm.faces), 'metal', smooth=True)
        finish_hero(part, bpy.context.scene.collection, materials)
    part = HeroPart('probe_ground_a')
    rbox(part, (0, 0, 0.05), (12, 12, 0.1), 'floor')
    finish_hero(part, bpy.context.scene.collection, materials)
    bpy.ops.wm.save_as_mainfile(filepath=output, compress=True)


main()
