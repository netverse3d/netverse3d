import math

import bpy
import numpy as np

FACE_SIZE = 512
EDGE_ROWS = 32
ATLAS_HEIGHT = FACE_SIZE + EDGE_ROWS
EDGE_NORMAL = 'credit-coin-reeding'
MINT_COLOR = 'credit-coin-inscription'
ARC_LEGEND = 'NETVERSE'
FACE_LEGEND = 'XÈNG'


def lettering(body):
    curve = bpy.data.curves.new('mint_lettering', 'FONT')
    curve.body = body
    curve.resolution_u = 8
    stamp = bpy.data.objects.new('mint_lettering', curve)
    bpy.context.scene.collection.objects.link(stamp)
    try:
        graph = bpy.context.evaluated_depsgraph_get()
        mesh = bpy.data.meshes.new_from_object(stamp.evaluated_get(graph), depsgraph=graph)
        try:
            mesh.calc_loop_triangles()
            points = np.array([(vertex.co.x, vertex.co.y) for vertex in mesh.vertices])
            low, high = points.min(axis=0), points.max(axis=0)
            return points - (low + high) / 2, np.array([face.vertices[:] for face in mesh.loop_triangles])
        finally:
            bpy.data.meshes.remove(mesh)
    finally:
        bpy.data.objects.remove(stamp, do_unlink=True)
        bpy.data.curves.remove(curve)


def mark_text(mask, body, centre, max_width, max_height, angle, radius):
    vertices, triangles = lettering(body)
    width, height = np.ptp(vertices, axis=0)
    vertices *= min(max_width / width, max_height / height)
    cosine, sine = math.cos(angle), math.sin(angle)
    rotation = np.array(((cosine, sine), (-sine, cosine)))
    vertices = (vertices @ rotation + centre + radius) * FACE_SIZE / (2 * radius)

    for a, b, c in vertices[triangles]:
        low = np.maximum(np.floor(np.min((a, b, c), axis=0)).astype(int), 0)
        high = np.minimum(np.ceil(np.max((a, b, c), axis=0)).astype(int), FACE_SIZE)
        x, y = np.meshgrid(np.arange(low[0], high[0]) + 0.5, np.arange(low[1], high[1]) + 0.5)
        edges = [(q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])
                 for p, q in ((a, b), (b, c), (c, a))]
        inside = np.logical_or(np.all(np.array(edges) >= 0, axis=0),
                               np.all(np.array(edges) <= 0, axis=0))
        mask[low[1]:high[1], low[0]:high[0]] |= inside


def inscription(radius):
    mask = np.zeros((FACE_SIZE, FACE_SIZE), dtype=bool)
    mark_text(mask, FACE_LEGEND, (0, -0.0011), 0.029, 0.0124, 0, radius)
    for index, letter in enumerate(ARC_LEGEND):
        angle = math.radians((index - (len(ARC_LEGEND) - 1) / 2) * 11.6)
        centre = (0.0168 * math.sin(angle), 0.0168 * math.cos(angle))
        mark_text(mask, letter, centre, 0.0027, 0.0031, -angle, radius)

    axis = (np.arange(FACE_SIZE) + 0.5) * 2 * radius / FACE_SIZE - radius
    x, z = np.meshgrid(axis, axis)
    for step in range(56):
        angle = math.tau * step / 56
        dx = x - 0.02065 * math.cos(angle)
        dz = z - 0.02065 * math.sin(angle)
        mask |= dx * dx + dz * dz < 0.00025 ** 2
    mask |= (np.abs(x) < 0.0046) & (np.abs(z + 0.009) < 0.00019)

    bevel = np.array((1, 4, 6, 4, 1)) / 16
    height = np.apply_along_axis(lambda line: np.convolve(line, bevel, mode='same'), 0, mask)
    return np.apply_along_axis(lambda line: np.convolve(line, bevel, mode='same'), 1, height)


def packed_image(name, pixels, colorspace):
    image = bpy.data.images.new(name, width=FACE_SIZE, height=ATLAS_HEIGHT, alpha=False)
    image.colorspace_settings.name = colorspace
    image.pixels.foreach_set(pixels.astype(np.float32).ravel())
    image.pack()
    return image


def mint_textures(radius):
    height = inscription(radius)
    dz, dx = np.gradient(height * 0.00014, 2 * radius / FACE_SIZE)
    scale = np.sqrt(dx * dx + dz * dz + 1)
    normals = np.ones((ATLAS_HEIGHT, FACE_SIZE, 4))
    normals[:, :, :2] = 0.5
    normals[EDGE_ROWS:, :, 0] -= dx / (2 * scale)
    normals[EDGE_ROWS:, :, 1] -= dz / (2 * scale)
    normals[EDGE_ROWS:, :, 2] = 0.5 + 0.5 / scale

    groove = 0.45 * np.sin(math.tau * 45 * (np.arange(FACE_SIZE) + 0.5) / FACE_SIZE)
    normals[:EDGE_ROWS - 2, :, 0] += groove / 2
    normals[:EDGE_ROWS - 2, :, 2] = 0.5 + np.sqrt(1 - groove * groove) / 2

    copper = np.ones_like(normals)
    copper[EDGE_ROWS:, :, :3] = (0.78 + 0.22 * height)[:, :, None]
    return (
        packed_image(EDGE_NORMAL, normals, 'Non-Color'),
        packed_image(MINT_COLOR, copper, 'sRGB'),
    )
