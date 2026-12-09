import json
import math
from array import array

from mathutils import Vector

from facade_layout import facade_layout, facade_margin, mask_sample
from hero_kit import PALETTE_ROWS
from hero_tower_geometry import facade_box


class FacadeAtlas:
    columns = 4
    rows = 8
    tile = 128

    def __init__(self, columns=4, rows=8, tile=128, image_name='facade-index-atlas'):
        self.columns = columns
        self.rows = rows
        self.tile = tile
        self.image_name = image_name
        self.layouts = []
        self.indices = {}

    def register(self, layout):
        key = json.dumps(layout, sort_keys=True)
        if key not in self.indices:
            if len(self.layouts) >= self.columns * self.rows:
                raise ValueError('Facade atlas capacity exceeded')
            self.indices[key] = len(self.layouts)
            self.layouts.append(layout)
        return self.indices[key]

    def uv(self, index, x, z, layout):
        u = min(1 - 0.5 / self.tile, max(0.5 / self.tile, x / layout['width'] + 0.5))
        v = min(1 - 0.5 / self.tile, max(0.5 / self.tile, z / layout['height']))
        return ((index % self.columns + u) / self.columns,
                (index // self.columns + v) / self.rows)

    def attach(self, material):
        import bpy

        if len(PALETTE_ROWS) > 128:
            raise ValueError('Facade index atlas requires at most 128 palette rows')
        width, height = self.columns * self.tile, self.rows * self.tile
        image = bpy.data.images.new(self.image_name, width=width, height=height, alpha=False)
        image.colorspace_settings.name = 'Non-Color'
        pixels = array('f', [0]) * (width * height * 4)
        for index, layout in enumerate(self.layouts):
            for py in range(self.tile):
                z = (py + 0.5) / self.tile * layout['height']
                for px in range(self.tile):
                    x = ((px + 0.5) / self.tile - 0.5) * layout['width']
                    sample = mask_sample(layout, x, z)
                    offset = (((index // self.columns * self.tile + py) * width)
                              + index % self.columns * self.tile + px) * 4
                    pixels[offset] = sample['key']
                    pixels[offset + 1] = (PALETTE_ROWS.index(sample['row']) + 0.5) / len(PALETTE_ROWS)
                    pixels[offset + 2] = 0.25 + 0.75 * sample['score'] if sample['glass'] else 0
                    pixels[offset + 3] = 1
        image.pixels.foreach_set(pixels)
        image.file_format = 'PNG'
        image.pack()
        tree = material.node_tree
        uv = tree.nodes.new('ShaderNodeUVMap')
        uv.uv_map = 'palette'
        texture = tree.nodes.new('ShaderNodeTexImage')
        texture.image = image
        texture.interpolation = 'Closest'
        texture.extension = 'EXTEND'
        tree.links.new(uv.outputs['UV'], texture.inputs['Vector'])
        tree.links.new(texture.outputs['Color'], tree.nodes.get('Principled BSDF').inputs['Base Color'])
        return image


ATLAS = FacadeAtlas()


WALL_SETBACK = 0.04


def facade_grid(part, width, height, columns=3, rows=2, style='curtain', frame_depth=0.12,
                seed=17, lit_ratio=1 / 3, origin=(0, 0, 0), rotation=None, low=False,
                fin_projection=0.035):
    if not math.isfinite(frame_depth) or frame_depth <= 0:
        raise ValueError('Frame depth must be finite and positive')
    if not math.isfinite(fin_projection) or fin_projection <= 0:
        raise ValueError('Fin projection must be finite and positive')
    layout = facade_layout(width, height, columns, rows, style, seed, lit_ratio)
    atlas_index = ATLAS.register(layout)
    offset = Vector(origin)

    def point(x, y, z):
        local = Vector((x, y, z))
        return (rotation @ local if rotation is not None else local) + offset

    def points(rect, y):
        x0, z0, x1, z1 = rect
        return [point(x0, y, z0), point(x0, y, z1), point(x1, y, z1), point(x1, y, z0)]

    def wall(rect):
        x0, z0, x1, z1 = rect
        if x1 - x0 > 1e-6 and z1 - z0 > 1e-6:
            part.poly(points(rect, -WALL_SETBACK), 'wall' if style == 'punched' else 'metal')

    if low:
        u0, v0 = ATLAS.uv(atlas_index, -width / 2, 0, layout)
        u1, v1 = ATLAS.uv(atlas_index, width / 2, height, layout)
        vertices = [point(-width / 2, 0, 0), point(width / 2, 0, 0),
                    point(width / 2, 0, height), point(-width / 2, 0, height)]
        part.image_rect(list(reversed(vertices)), 'decal', (u0, v1, u1, v0))
        return layout

    previous_z = 0
    for row in range(rows):
        cells = layout['cells'][row * columns:(row + 1) * columns]
        z0, z1 = cells[0]['rect'][1], cells[0]['rect'][3]
        wall((-width / 2, previous_z, width / 2, z0))
        previous_x = -width / 2
        for cell in cells:
            x0, _, x1, _ = cell['rect']
            wall((previous_x, z0, x0, z1))
            previous_x = x1
            rect = cell['rect']
            inner = points(rect, 0)
            outer = points((x0 - 0.025, z0 - 0.025, x1 + 0.025, z1 + 0.025), -0.008)
            recessed = points(rect, -frame_depth)
            for index in range(4):
                next_index = (index + 1) % 4
                part.poly([outer[index], outer[next_index], inner[next_index], inner[index]], 'metal')
                part.poly([inner[index], inner[next_index], recessed[next_index], recessed[index]], 'body')
            u, v = ATLAS.uv(atlas_index, (x0 + x1) / 2, (z0 + z1) / 2, layout)
            part.image_rect(recessed, 'decal', (u, v, u, v))
        wall((previous_x, z0, width / 2, z1))
        previous_z = z1
    wall((-width / 2, previous_z, width / 2, height))
    if style == 'fins':
        margin = facade_margin(width, height)
        pitch = (width - 2 * margin) / columns
        first = layout['cells'][0]['rect']
        gap = pitch - (first[2] - first[0])
        fin_width = min(0.07, gap - 0.06)
        fin_depth = fin_projection + WALL_SETBACK + 0.02
        for column in range(columns + 1):
            x = -width / 2 + margin + column * pitch
            facade_box(part, point(x, fin_projection - fin_depth / 2, height / 2),
                       (fin_width, fin_depth, height), 'body', radius=0.008, rot=rotation)
    return layout


def facade_patch(part, layout, bounds, point, low=False, detail_height=8):
    x0, z0, x1, z1 = bounds
    if x1 <= x0 or z1 <= z0:
        return
    index = ATLAS.register(layout)

    def vertices(rect, depth):
        left, bottom, right, top = rect
        return [point(left, depth, bottom), point(right, depth, bottom),
                point(right, depth, top), point(left, depth, top)]

    u0, v0 = ATLAS.uv(index, x0, z0, layout)
    u1, v1 = ATLAS.uv(index, x1, z1, layout)
    part.image_rect(vertices(bounds, 0 if low else -0.12), 'decal', (u0, v0, u1, v1))
    if low:
        return
    for cell in layout['cells'][:layout['columns']]:
        left = max(x0, cell['rect'][0] - 0.06)
        right = min(x1, cell['rect'][0])
        if right > left:
            part.poly(vertices((left, z0, right, z1), 0.012), 'metal')
    for row in range(layout['rows']):
        cells = layout['cells'][row * layout['columns']:(row + 1) * layout['columns']]
        bottom = cells[0]['rect'][1] - 0.06
        top = min(z1, bottom + 0.10)
        bottom = max(z0, bottom)
        if top > bottom:
            part.poly(vertices((x0, bottom, x1, top), 0.005), 'metal')
        for cell in cells:
            left, bottom, right, top = cell['rect']
            if bottom < z0 or top > min(z1, detail_height) or left < x0 or right > x1:
                continue
            outer = vertices((left - 0.025, bottom - 0.025, right + 0.025, top + 0.025), 0.025)
            inner = vertices((left, bottom, right, top), -0.015)
            recessed = vertices((left, bottom, right, top), -0.12)
            for edge in range(4):
                next_edge = (edge + 1) % 4
                part.poly([outer[edge], outer[next_edge], inner[next_edge], inner[edge]], 'metal')
                part.poly([inner[edge], inner[next_edge], recessed[next_edge], recessed[edge]], 'body')
