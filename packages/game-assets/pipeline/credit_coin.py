import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

sys.path.insert(0, str(Path(__file__).resolve().parent))
from credit_coin_finish import ATLAS_HEIGHT, EDGE_ROWS, FACE_SIZE, mint_textures
from hero_kit import PALETTE_ROWS

NAME = 'credit_coin_a'
RADIUS = 0.025
SEGMENTS = 54
RELIEF = 0.00028
FIELD = ('body', (0.24, 0.115, 0.044, 1))
RIM = ('top', (0.41, 0.241, 0.103, 1))
EDGE = ('metal', (0.35, 0.188, 0.073, 1))
STAMP = ('trim', (0.43, 0.239, 0.096, 1))
PROFILE = (
    (0.0227, -0.00185),
    (0.02435, -0.0022),
    (RADIUS, -0.00162),
    (RADIUS, 0.00162),
    (0.02435, 0.0022),
    (0.0227, 0.00185),
)
FRONT_MARK = (
    (0.0, 0.0), (0.23, 0.0), (0.77, 0.64), (0.77, 0.0), (1.0, 0.0),
    (1.0, 1.0), (0.77, 1.0), (0.23, 0.36), (0.23, 1.0), (0.0, 1.0),
)


def coin_rings():
    return [
        (
            radius * math.cos(math.tau * step / SEGMENTS),
            depth,
            RADIUS + radius * math.sin(math.tau * step / SEGMENTS),
        )
        for radius, depth in PROFILE
        for step in range(SEGMENTS)
    ]


def rim_faces():
    faces = []
    for ring in range(len(PROFILE) - 1):
        start = ring * SEGMENTS
        for index in range(SEGMENTS):
            a = start + index
            b = start + (index + 1) % SEGMENTS
            faces.append((b, a, a + SEGMENTS, b + SEGMENTS))
    return faces


def mint_face(vertices, faces, finishes, start, direction, outlines):
    rim = [vertices[index] for index in range(start, start + SEGMENTS)]
    depth = rim[0][1]
    points = [Vector((x, z - RADIUS)) for x, _, z in rim]
    regions = []
    for outline in outlines:
        begin = len(points)
        points.extend(Vector(point) for point in outline)
        regions.append(list(range(begin, len(points))))

    boundary = [(index, (index + 1) % SEGMENTS) for index in range(SEGMENTS)]
    coords, _, triangles, origins, _, layers = delaunay_2d_cdt(
        points, boundary, regions, 0, 1e-7,
    )
    indices = {
        (index, False): start + source[0]
        for index, source in enumerate(origins)
        if source and source[0] < SEGMENTS
    }

    def use_vertex(index, stamped):
        key = (index, stamped)
        if key not in indices:
            x, z = coords[index]
            y = depth + direction * RELIEF if stamped else depth
            indices[key] = len(vertices)
            vertices.append((x, y, RADIUS + z))
        return indices[key]

    field_edges = {}
    stamp_edges = set()
    for triangle, layer in zip(triangles, layers, strict=True):
        a, b, c = (coords[index] for index in triangle)
        signed_area = (b - a).cross(c - a)
        ordered = list(reversed(triangle)) if signed_area * direction > 0 else triangle
        stamped = bool(layer)
        faces.append(tuple(use_vertex(index, stamped) for index in ordered))
        finishes.append((STAMP if stamped else FIELD, False))
        for a, b in zip(ordered, ordered[1:] + ordered[:1], strict=True):
            key = tuple(sorted((a, b)))
            if stamped:
                stamp_edges.add(key)
            else:
                field_edges[key] = (a, b)

    for a, b in (edge for key, edge in field_edges.items() if key in stamp_edges):
        faces.append((
            use_vertex(b, False), use_vertex(a, False),
            use_vertex(a, True), use_vertex(b, True),
        ))
        finishes.append((EDGE, False))


def mint_material():
    brass = bpy.data.materials.new('surface')
    nodes = brass.node_tree.nodes
    links = brass.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Metallic'].default_value = 0.58
    shader.inputs['Roughness'].default_value = 0.43
    color = nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Col'

    uv = nodes.new('ShaderNodeUVMap')
    uv.uv_map = 'mint'
    relief_image, tint_image = mint_textures(RADIUS)
    relief = nodes.new('ShaderNodeTexImage')
    relief.image = relief_image
    normal = nodes.new('ShaderNodeNormalMap')
    normal.uv_map = uv.uv_map
    links.new(uv.outputs['UV'], relief.inputs['Vector'])
    links.new(relief.outputs['Color'], normal.inputs['Color'])
    links.new(normal.outputs['Normal'], shader.inputs['Normal'])

    tint = nodes.new('ShaderNodeTexImage')
    tint.image = tint_image
    multiply = nodes.new('ShaderNodeMixRGB')
    multiply.blend_type = 'MULTIPLY'
    multiply.inputs[0].default_value = 1
    links.new(uv.outputs['UV'], tint.inputs['Vector'])
    links.new(tint.outputs['Color'], multiply.inputs[1])
    links.new(color.outputs['Color'], multiply.inputs[2])
    links.new(multiply.outputs['Color'], shader.inputs['Base Color'])
    return brass


def make_coin():
    vertices = coin_rings()
    faces = rim_faces()
    finishes = (
        [(RIM, True)] * (2 * SEGMENTS)
        + [(EDGE, True)] * SEGMENTS
        + [(RIM, True)] * (2 * SEGMENTS)
    )
    mark = [((0.5 - x) * 0.0211, (0.5 - y) * 0.0217) for x, y in FRONT_MARK]
    back_face = len(faces)
    faces.append(tuple(range(SEGMENTS)))
    finishes.append((STAMP, False))
    mint_face(vertices, faces, finishes, (len(PROFILE) - 1) * SEGMENTS, 1, (mark,))

    mesh = bpy.data.meshes.new(NAME)
    mesh.from_pydata(vertices, [], faces)
    colors = mesh.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER')
    palette = mesh.uv_layers.new(name='palette')
    mint = mesh.uv_layers.new(name='mint')
    for polygon, ((row, color), smooth) in zip(mesh.polygons, finishes, strict=True):
        polygon.use_smooth = smooth
        v = 1 - (PALETTE_ROWS.index(row) + 0.5) / len(PALETTE_ROWS)
        barrel = 2 * SEGMENTS <= polygon.index < 3 * SEGMENTS
        shade = color
        if barrel and polygon.index % 2:
            shade = tuple(component * 0.83 for component in color[:3]) + (color[3],)
        for loop in polygon.loop_indices:
            colors.data[loop].color = shade
            palette.data[loop].uv = (0.5, v)
            if barrel:
                vertex = mesh.loops[loop].vertex_index
                step = vertex % SEGMENTS
                if polygon.index % SEGMENTS == SEGMENTS - 1 and step == 0:
                    step = SEGMENTS
                height = 4 if vertex < 3 * SEGMENTS else EDGE_ROWS - 4
                mint.data[loop].uv = (step / SEGMENTS, height / ATLAS_HEIGHT)
            elif polygon.index == back_face:
                x, _, z = mesh.vertices[mesh.loops[loop].vertex_index].co
                u = (x + RADIUS) / (2 * RADIUS)
                atlas_v = (EDGE_ROWS + z * FACE_SIZE / (2 * RADIUS)) / ATLAS_HEIGHT
                mint.data[loop].uv = (u, atlas_v)
            else:
                mint.data[loop].uv = (0.5, (EDGE_ROWS - 1) / ATLAS_HEIGHT)
    mesh.update()
    mesh.materials.append(mint_material())
    coin = bpy.data.objects.new(NAME, mesh)
    bpy.context.scene.collection.objects.link(coin)
    print(NAME, sum(len(face.vertices) - 2 for face in mesh.polygons), 'triangles')


def main():
    output = sys.argv[sys.argv.index('--') + 1]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.scene.unit_settings.system = 'METRIC'
    make_coin()
    bpy.ops.wm.save_as_mainfile(filepath=output, compress=True)


main()
