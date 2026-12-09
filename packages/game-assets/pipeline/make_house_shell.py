import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero_facade import STOREY, WALL_DEPTH, WIDTH, crisp_box
from hero_kit import HeroPart, bake_isolated, finish_hero

OUTPUT = sys.argv[sys.argv.index('--') + 1]
HALF = WIDTH
FRONT = WALL_DEPTH / 2
BACK = WIDTH * 2 - WALL_DEPTH / 2
INNER = HALF - WALL_DEPTH
MASKS = {'a': (True, True), 'b': (False, True), 'c': (True, False), 'd': (False, False)}


def wall(part, x0, x1, y0, y1, height, normal):
    part.oriented_poly([(x0, y0, 0), (x1, y1, 0), (x1, y1, height), (x0, y0, height)], normal, 'wall')


def body(variant, left, right, covered_front=False):
    part = HeroPart('house_body_' + variant)
    wall(part, -HALF, HALF, BACK, BACK, STOREY, (0, 1, 0))
    wall(part, -INNER if left else -HALF, INNER if right else HALF, BACK - WALL_DEPTH, BACK - WALL_DEPTH, STOREY, (0, -1, 0))
    front = -FRONT if covered_front else FRONT
    if covered_front:
        wall(part, -HALF, HALF, front, front, STOREY, (0, -1, 0))
    for sign, exposed in ((-1, left), (1, right)):
        if not exposed:
            continue
        wall(part, sign * HALF, sign * HALF, front, BACK, STOREY, (sign, 0, 0))
        wall(part, sign * INNER, sign * INNER, front, BACK - WALL_DEPTH, STOREY, (-sign, 0, 0))
        if not covered_front:
            wall(part, sign * INNER, sign * HALF, front, front, STOREY, (0, -1, 0))
    return part


def roof(variant, left, right, flat=False, covered_front=False):
    part = HeroPart('house_roof_' + variant)
    thickness = 0.24
    parapet = 0.7
    slab_front = -FRONT if covered_front else 1.28 / 2 if flat else FRONT
    parapet_front = FRONT if covered_front else 0.55 + 0.1 / 2 if flat else FRONT
    crisp_box(part, (0, (slab_front + BACK) / 2, thickness / 2), (HALF * 2, BACK - slab_front, thickness), 'top')
    crisp_box(part, (0, BACK - WALL_DEPTH / 2, (thickness + parapet) / 2), (HALF * 2, WALL_DEPTH, parapet - thickness), 'wall')
    if covered_front:
        crisp_box(part, (0, 0, (thickness + parapet) / 2), (HALF * 2, WALL_DEPTH, parapet - thickness), 'wall')
    for sign, exposed in ((-1, left), (1, right)):
        if exposed:
            crisp_box(part, (sign * (HALF - WALL_DEPTH / 2), (parapet_front + BACK - WALL_DEPTH) / 2, (thickness + parapet) / 2), (WALL_DEPTH, BACK - WALL_DEPTH - parapet_front, parapet - thickness), 'wall')
    return part


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    materials = [bpy.data.materials.new(name) for name in ('surface', 'glow', 'display', 'decal', 'legend')]
    for material in materials:
        material.use_nodes = True
    built = {}
    for variant, (left, right) in MASKS.items():
        for part in (body(variant, left, right), body(chr(ord(variant) + 4), left, right, covered_front=True), roof(variant, left, right), roof(chr(ord(variant) + 4), left, right, flat=True), roof(chr(ord(variant) + 8), left, right, covered_front=True)):
            built[part.name] = finish_hero(part, scene.collection, materials)
    bake_isolated(scene, scene.collection, built, materials[0], 'house-shell-lightmap', 0.6, ground_for=lambda name: False)
    bpy.ops.wm.save_as_mainfile(filepath=OUTPUT, compress=True)


main()
