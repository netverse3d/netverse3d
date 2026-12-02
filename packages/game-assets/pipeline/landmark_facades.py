from functools import lru_cache
from math import cos, pi, sin

from facade_grid import facade_patch
from facade_layout import facade_layout
from hero_kit import lerp_table


@lru_cache(maxsize=8)
def tower_layout(width, height, columns, rows, seed):
    return facade_layout(width, height, columns, rows, seed=seed)


def flat_facade(part, start, end, bottom, top, occupied, floors, seed, low):
    layout = tower_layout(9, occupied, 3, floors, seed)
    dx, dy = end[0] - start[0], end[1] - start[1]
    length = (dx * dx + dy * dy) ** 0.5

    def point(x, depth, z):
        ratio = x / 9 + 0.5
        return (start[0] + dx * ratio + dy / length * depth,
                start[1] + dy * ratio - dx / length * depth, z)

    facade_patch(part, layout, (-4.5, bottom, 4.5, min(top, occupied)), point, low=low)
    if top > occupied:
        lower = max(bottom, occupied)
        part.poly([point(-4.5, 0, lower), point(4.5, 0, lower),
                   point(4.5, 0, top), point(-4.5, 0, top)], 'metal')


def curved_facade(part, profile, base, start, end, bottom, top, occupied, floors, low):
    layout = tower_layout(48, occupied, 48, floors, 319)
    tables = [tuple((ring[0], ring[i]) for ring in profile) for i in range(1, 5)]

    def point(x, depth, z):
        angle = 2 * pi * (x + 24) / 48
        cx, cy, rx, ry = (lerp_table(table, z + base) for table in tables)
        return (cx + (rx + depth) * cos(angle), cy + (ry + depth) * sin(angle), z)

    facade_patch(part, layout, (start, bottom, end, top), point, low=low)


def roof_edges(part, ring, height=0.10, edges=None):
    for edge in range(len(ring)) if edges is None else edges:
        start, end = ring[edge], ring[(edge + 1) % len(ring)]
        dx, dy = end[0] - start[0], end[1] - start[1]
        length = (dx * dx + dy * dy) ** 0.5
        ox, oy = dy / length * 0.02, -dx / length * 0.02
        a = (start[0] + ox, start[1] + oy, start[2])
        b = (end[0] + ox, end[1] + oy, end[2])
        part.poly([(a[0], a[1], a[2] - height), (b[0], b[1], b[2] - height), b, a], 'strip')
