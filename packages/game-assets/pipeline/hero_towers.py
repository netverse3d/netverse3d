from math import cos, pi, sin

from mathutils import Matrix, Vector

from facade_grid import facade_grid
from hero_kit import HeroPart
from hero_solid import rbox
from hero_tower_geometry import facade_box, remove_floor_bottoms


def face(part, kind, lit, low, side=False, corner=False):
    rotation = Matrix.Rotation(pi / 2, 3, 'Z') if side else None
    if kind not in ('shop', 'lobby'):
        shift = (-0.025 if side else 0.025) if corner else 0
        origin = Vector((shift, 1.95, 0))
        facade_grid(part, 3.95 if corner else 4, 4, 3, 1,
                    style='fins' if kind in ('technical', 'louver') else 'curtain',
                    seed=91 if lit else 17, origin=rotation @ origin if side else origin,
                    rotation=rotation, low=low)
        return

    def box(center, size, row, bevel=0.015):
        if side:
            center = (center[0] * 0.97, center[1] - 0.017, center[2] + 0.013)
            size = (size[0] * 0.97, size[1], size[2])
        point = rotation @ Vector(center) if side else center
        facade_box(part, point, size, row, radius=bevel, low=low, rot=rotation,
                   caps=size[1] >= 0.1)

    box((0, 1.77, 2), (4, 0.18, 4), 'wall')
    for z in (0.16, 3.8):
        box((0, 1.87, z), (3.9, 0.24, 0.26), 'metal')
    for x in (-1.87, 1.87):
        box((x, 1.9, 2), (0.24, 0.2, 3.4), 'body')
    count = 2 if low else 3
    for index in range(count):
        width = 3.4 / count
        x = (index - (count - 1) / 2) * width
        box((x, 1.885, 2.12), (width - 0.09, 0.055, 2.9),
            'screen' if lit and index % 2 == 0 else 'soft', 0)
        if not low:
            box((x - width / 2, 1.95, 2.1), (0.045, 0.06, 2.95), 'metal', 0)
    if kind == 'louver':
        for z in ((1.2, 2.6) if low else (0.8, 1.5, 2.2, 2.9, 3.6)):
            box((0, 1.98, z), (3.5, 0.04, 0.11), 'metal', 0)
    if kind == 'technical':
        for x in (-1.05, 1.05):
            box((x, 1.98, 1.9), (0.82, 0.04, 2.15), 'body', 0)
        if not low:
            for z in (1.1, 1.5, 1.9, 2.3, 2.7):
                box((0, 1.98, z), (3.5, 0.035, 0.075), 'metal', 0)
    if kind in ('shop', 'lobby'):
        box((0, 1.96, 3.32), (3.55, 0.07, 0.5), 'top')
        box((0, 1.999, 3.34), (2.7, 0.012, 0.1), 'strip', 0)
        box((0, 1.96, 1.45), (0.075, 0.055, 2.75), 'metal', 0)
        if not low:
            box((0.16, 1.995, 1.4), (0.035, 0.025, 0.35), 'metal', 0)
    if not low:
        for x in (-1.84, 1.84):
            box((x, 1.993, 0.42), (0.07, 0.009, 0.35), 'floor', 0)


def rounded_corner(part, low):
    segments = 8
    outline = [(2, -2), (2, 2), (0, 2)]
    outline.extend((-2 * sin(pi * step / (2 * segments)),
                    2 * cos(pi * step / (2 * segments)))
                   for step in range(1, segments + 1))
    outline.append((-2, -2))
    for z, thickness in ((0, 0.3), (3.7, 0.3)):
        part.loft([[(x, y, z) for x, y in outline],
                   [(x, y, z + thickness) for x, y in outline]],
                  lambda _r, _c: 'metal', levels=0, smooth=False)
    for step in range(segments):
        a = pi * step / (2 * segments)
        b = pi * (step + 1) / (2 * segments)
        middle = (a + b) / 2
        origin = (-0.975 * (sin(a) + sin(b)), 0.975 * (cos(a) + cos(b)), 0.3)
        facade_grid(part, 3.9 * sin((b - a) / 2), 3.4, 1, 3,
                    frame_depth=0.07, seed=17 + step * 13, origin=origin,
                    rotation=Matrix.Rotation(middle, 3, 'Z'), low=low)
    for x, y in ((0, 1.96), (-1.96, 0)):
        rbox(part, (x, y, 2), (0.06, 0.06, 3.5), 'metal')
    facade_grid(part, 2, 3.4, 2, 2, seed=173, origin=(1, 1.95, 0.3), low=low)
    facade_grid(part, 2, 3.4, 2, 2, seed=191, origin=(-1.95, -1, 0.3),
                rotation=Matrix.Rotation(pi / 2, 3, 'Z'), low=low)


def facade_module(slot, variant, low):
    name = f'tower_{slot}_{variant}' + ('_low' if low else '')
    part = HeroPart(name)
    if slot == 'corner' and variant == 'b':
        rounded_corner(part, low)
        return part
    corner = slot in ('corner', 'podium_corner')
    face(part, slot, variant == 'b', low, corner=corner)
    if corner:
        face(part, 'glass', False, low, side=True, corner=True)
    rbox(part, (0, 0, 0.1), (3.93, 3.93, 0.2), 'floor')
    remove_floor_bottoms(part, low=low)
    return part


def roof_module(slot, variant, low):
    part = HeroPart(f'tower_{slot}_{variant}' + ('_low' if low else ''))
    if low and slot == 'terrace':
        part.poly([(-2, -2, 0.24), (2, -2, 0.24),
                   (2, 2, 0.24), (-2, 2, 0.24)], 'top')
        part.poly([(-1.35, -0.7, 0.33), (1.35, -0.7, 0.33),
                   (1.35, 0.7, 0.33), (-1.35, 0.7, 0.33)], 'grass')
        for side in range(2 if variant == 'c' else 1 if variant == 'b' else 0):
            rotation = Matrix.Rotation(side * pi / 2, 3, 'Z')
            for height in (0.4, 1.21):
                facade_box(part, rotation @ Vector((0, 1.9, height + side * 0.023)),
                           (3.85, 0.08, 0.08), 'metal', low=True, rot=rotation)
            for x in ((-1.73, 0.03, 1.76) if side else (-1.8, 0, 1.8)):
                facade_box(part, rotation @ Vector((x, 1.9, 0.77)),
                           (0.065, 0.06, 0.88), 'metal', low=True, rot=rotation)
        return part
    rbox(part, (0, 0, 0.12), (4, 4, 0.24), 'top')
    if slot == 'terrace':
        rbox(part, (0, 0, 0.28), (2.7, 1.4, 0.1), 'grass')
        if not low:
            for x in (-0.85, 0, 0.85):
                part.revolve((x, 0, 0), 'z', [(0.3, 0.33, 'foliage'),
                             (0.46, 0.65, 'foliage'), (0.08, 1.05, 'foliage')],
                             segments=6)
        if variant in ('b', 'c'):
            for side in range(2 if variant == 'c' else 1):
                rotation = Matrix.Rotation(side * pi / 2, 3, 'Z')
                for height in (0.4, 1.21):
                    rbox(part, rotation @ Vector((0, 1.9, height + side * 0.023)),
                         (3.85, 0.08, 0.08), 'metal', rot=rotation)
                for x in ((-1.73, 0.03, 1.76) if side else (-1.8, 0, 1.8)):
                    rbox(part, rotation @ Vector((x, 1.9, 0.77)),
                         (0.065, 0.06, 0.88), 'metal', rot=rotation)
    else:
        rbox(part, (-0.5, -0.45, 1.3), (2.5, 2.3, 2.1), 'body', radius=0 if low else 0.04)
        rbox(part, (-0.5, -0.45, 2.42), (2.8, 2.6, 0.18), 'metal')
        for x in (-1.18, 1.18):
            rbox(part, (x, 0.75, 2), (0.1, 0.1, 3.5), 'metal')
        for z in (2.8, 3.5):
            rbox(part, (0, 0.75, z), (2.43, 0.08, 0.085), 'metal')
        rbox(part, (1.18, 0.75, 3.85), (0.16, 0.16, 0.2), 'strip')
        if not low:
            for z in (0.8, 1.1, 1.4, 1.7):
                rbox(part, (-0.5, 0.71, z), (1.8, 0.03, 0.075), 'metal')
    return part


def build_tower_parts():
    parts = []
    for low in (False, True):
        for slot in ('podium_corner', 'shop', 'lobby', 'glass', 'louver', 'technical', 'corner'):
            variants = ('a', 'b') if slot in ('glass', 'louver', 'technical', 'corner') else ('a',)
            parts.extend(facade_module(slot, variant, low) for variant in variants)
        parts.extend(roof_module('terrace', variant, low) for variant in ('a', 'b', 'c'))
        parts.append(roof_module('roof', 'a', low))
    return parts
