from math import pi

from mathutils import Matrix

from facade_grid import facade_grid
from hero_kit import ALL_ROWS, HeroPart
from hero_solid import rbox as solid_box
from hero_tower_geometry import facade_box, remove_floor_bottoms


def rbox(part, center, size, row, radius=0, low=None):
    low = getattr(part, 'low', False) if low is None else low
    facade_box(part, center, size, row, radius=radius, low=low, front=-1,
               caps=size[1] >= 0.1)


def facade(name, row, low):
    part = HeroPart(name)
    part.low = low
    rbox(part, (0, 0.16, 2), (4, 0.32, 4), row, radius=0.015, low=low)
    return part


def build_apartment(low=False, seed=17):
    part = facade('midrise_floor_a', 'wall', low)
    facade_grid(part, 3.35, 2.2, 3, 1, style='punched',
                seed=seed, origin=(0, -0.15, 1.13),
                rotation=Matrix.Rotation(pi, 3, 'Z'), low=low)
    rbox(part, (0, -0.51, 0.86), (3.76, 1.04, 0.19), 'top', radius=0.04)
    rbox(part, (0, -1.03, 1.48), (3.76, 0.07, 0.07), 'metal')
    for x in (-1.79, -0.89, 0, 0.89, 1.79):
        rbox(part, (x, -1.03, 1.18), (0.055, 0.055, 0.62), 'metal')
    for x in (() if low else (0.9, 1.12, 1.34, 1.56, 1.78)):
        rbox(part, (x, -0.58, 2.68), (0.05, 0.79, 0.95), 'trim')
    return part


def build_office(low=False, seed=17):
    part = facade('midrise_floor_b', 'wall', low)
    facade_grid(part, 3.86, 2.75, 3, 2, seed=seed,
                origin=(0, -0.17, 0.65), rotation=Matrix.Rotation(pi, 3, 'Z'), low=low)
    return part


def build_garage(low=False):
    part = facade('midrise_ground_b', 'wall', low)
    rbox(part, (0, -0.025, 1.18), (3.24, 0.075, 2.35), 'soft')
    part.prism_x([(-1.42, 0), (0, 0), (0, 0.37), (-1.42, 0.02)], -1.6, 1.6, 'floor')
    for x in (-1.76, 1.76):
        rbox(part, (x, -0.25, 1.25), (0.22, 0.50, 2.5), 'metal', radius=0 if low else 0.02)
    rbox(part, (0, -0.36, 2.53), (3.56, 0.70, 0.21), 'trim', radius=0 if low else 0.02)
    if not low:
        rbox(part, (0, -0.73, 2.54), (2.7, 0.045, 0.11), 'accent')
    return part


def build_roof(variant, low=False):
    part = HeroPart(f'midrise_roof_{variant}')
    solid_box(part, (0, 0, 0.09), (4, 4, 0.18), 'top')
    if variant == 'a':
        part.revolve((-0.92, 0.4, 0), 'z', [(0.66, 0.20, 'metal'), (0.66, 1.34, 'metal'),
                                             (0.46, 1.47, 'trim')], segments=8 if low else 16)
        for x in (0.38, 1.34):
            solid_box(part, (x, 0.1, 0.53), (0.72, 0.6, 0.7), 'body', radius=0.05)
            for z in (() if low else (0.35, 0.52, 0.69)):
                solid_box(part, (x, -0.216, z), (0.53, 0.035, 0.045), 'metal')
    else:
        for x in (-1.4, 1.4):
            for y in (-1.23, 1.23):
                solid_box(part, (x, y, 0.79), (0.08, 0.08, 1.22), 'metal')
        for y in ((-1.2, 1.2) if low else (-1.2, 0, 1.2)):
            part.tube([(-1.4, y, 1.41), (1.4, y, 1.41)], 0.022, 'metal', sides=4)
        solid_box(part, (0.19, 0, 0.95), (0.68, 0.036, 0.88), 'trim')
    return part


def build_housing_parts():
    parts = []
    for low in (False, True):
        for slot, builder in (('apartment', build_apartment), ('office', build_office), ('garage', build_garage)):
            for variant in (('a',) if slot == 'garage' else ('a', 'b')):
                part = builder(low) if slot == 'garage' else builder(low, seed=17 if variant == 'a' else 91)
                part.name = f'tower_{slot}_{variant}' + ('_low' if low else '')
                for vertex in part.bm.verts:
                    vertex.co.x = -vertex.co.x
                    vertex.co.y = -vertex.co.y * (0.7 if slot == 'garage' else 1) + 0.9
                for face in part.bm.faces:
                    if variant == 'a' and face[part.row_layer] == ALL_ROWS.index('screen'):
                        face[part.row_layer] = ALL_ROWS.index('soft')
                solid_box(part, (0, 0, 0.12), (3.93, 3.93, 0.18), 'floor')
                for x in (() if low else (-1.94, 1.94)):
                    solid_box(part, (x, 1.38, 2), (0.1, 1.14, 3.9), 'wall')
                remove_floor_bottoms(part, low=low)
                parts.append(part)
        for variant in ('a', 'b'):
            part = build_roof(variant, low)
            part.name = f'tower_housing_roof_{variant}' + ('_low' if low else '')
            parts.append(part)
    return parts
