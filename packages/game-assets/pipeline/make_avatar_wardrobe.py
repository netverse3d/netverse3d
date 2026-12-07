import json
import os
import sys

import bmesh
import bpy
from mathutils.kdtree import KDTree
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(ROOT, 'assets.config.json'), encoding='utf-8') as handle:
    CONFIG = json.load(handle)
with open(os.path.join(ROOT, CONFIG['character']['wardrobe']['catalog']), encoding='utf-8') as handle:
    CATALOG = json.load(handle)
OUTPUT = sys.argv[sys.argv.index('--') + 1]


def append(filename, names):
    with bpy.data.libraries.load(os.path.join(ROOT, 'source', filename), link=False) as (source, target):
        target.objects = names
    for ob in target.objects:
        bpy.context.scene.collection.objects.link(ob)
    return target.objects


def bind(ob, rig):
    ob.parent = rig
    ob.matrix_parent_inverse.identity()
    for modifier in ob.modifiers:
        if modifier.type == 'ARMATURE':
            modifier.object = rig
    if not any(modifier.type == 'ARMATURE' for modifier in ob.modifiers):
        ob.modifiers.new('skin', 'ARMATURE').object = rig


def category(material, z):
    if material in ('skin', 'face_canvas'):
        return 'skin'
    if material in ('hoodie', 'rib', 'logo_canvas') or material == 'cord' and z > 0.55:
        return 'upper'
    if material in ('jeans', 'denim'):
        return 'lower'
    return 'footwear'


def extract(source, name, slot, rig):
    ob = source.copy()
    ob.data = source.data.copy()
    ob.name = name
    bpy.context.scene.collection.objects.link(ob)
    mesh = bmesh.new()
    mesh.from_mesh(ob.data)
    remove = [face for face in mesh.faces if category(ob.material_slots[face.material_index].material.name, face.calc_center_median().z) != slot]
    bmesh.ops.delete(mesh, geom=remove, context='FACES')
    bmesh.ops.delete(mesh, geom=[vertex for vertex in mesh.verts if not vertex.link_faces], context='VERTS')
    mesh.to_mesh(ob.data)
    mesh.free()
    bind(ob, rig)
    return ob


def copy(source, name, rig):
    ob = source.copy()
    ob.data = source.data.copy()
    ob.name = name
    bpy.context.scene.collection.objects.link(ob)
    bind(ob, rig)
    return ob


def material(name, color, roughness=0.7):
    result = bpy.data.materials.new(name)
    result.diffuse_color = (*color, 1)
    result.use_nodes = True
    shader = result.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    return result


def skin(ob, rig, body, tree, bone=None):
    bpy.context.view_layer.update()
    for vertex in ob.data.vertices:
        if bone:
            weights = [(bone, 1)]
        else:
            point = ob.matrix_world @ vertex.co
            _, index, _ = tree.find(point)
            weights = [(body.vertex_groups[group.group].name, group.weight) for group in body.data.vertices[index].groups if body.vertex_groups[group.group].name in rig.data.bones]
        total = sum(weight for _, weight in weights)
        if not total:
            raise RuntimeError('Generated vertex has no rig weights')
        for name, weight in weights:
            group = ob.vertex_groups.get(name) or ob.vertex_groups.new(name=name)
            group.add([vertex.index], weight / total, 'REPLACE')
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bind(ob, rig)
    return ob


def box(position, size, mat, rig, body, tree, bone=None):
    if bone is None and position[1] < -0.12 and position[2] > 0.65 and abs(position[0]) < 0.21:
        point, _, _ = tree.find(Vector(position))
        position = (position[0], point.y - size[1] * 0.35, position[2])
    bpy.ops.mesh.primitive_cube_add(size=1, location=position)
    ob = bpy.context.object
    ob.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = ob.modifiers.new('edge', 'BEVEL')
    bevel.width = min(size) * 0.2
    bevel.segments = 2
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    ob.data.materials.append(mat)
    return skin(ob, rig, body, tree, bone)


def ellipsoid(position, size, mat, rig, body, tree, bone='head'):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=1, location=position)
    ob = bpy.context.object
    ob.scale = size
    ob.data.materials.append(mat)
    if mat.name == 'hair':
        colors = ob.data.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER')
        for entry in colors.data:
            entry.color = (0.22, 0.12, 0.3, 1)
    for face in ob.data.polygons:
        face.use_smooth = True
    return skin(ob, rig, body, tree, bone)


def ring(position, radius, thickness, mat, rig, body, tree, bone):
    bpy.ops.mesh.primitive_torus_add(major_segments=32, minor_segments=8, major_radius=radius, minor_radius=thickness, location=position)
    ob = bpy.context.object
    ob.scale.y = 0.9
    ob.data.materials.append(mat)
    for face in ob.data.polygons:
        face.use_smooth = True
    return skin(ob, rig, body, tree, bone)


def join(parts, name, rig):
    if len(parts) == 1:
        parts[0].name = name
        return parts[0]
    bpy.ops.object.select_all(action='DESELECT')
    for ob in parts:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = name
    bind(ob, rig)
    return ob


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    rig, body = append('character-base.blend', [CONFIG['rig'], 'body'])
    rig.animation_data_clear()
    for bone in rig.pose.bones:
        bone.matrix_basis.identity()
    tree = KDTree(len(body.data.vertices))
    for vertex in body.data.vertices:
        tree.insert(body.matrix_world @ vertex.co, vertex.index)
    tree.balance()
    hair = append('hair-default.blend', ['hair'])[0]
    accessories = {ob.name: ob for ob in append('accessories.blend', ['glasses', 'headset', 'backpack'])}
    for ob in [hair, *accessories.values()]:
        bind(ob, rig)
    bases = {slot: extract(body, 'base_' + slot, slot, rig) for slot in ('skin', 'upper', 'lower', 'footwear')}
    cloth = material('wardrobe_cloth', (0.22, 0.29, 0.34))
    trim = material('wardrobe_trim', (0.07, 0.075, 0.085), 0.5)
    metal = material('wardrobe_metal', (0.38, 0.4, 0.42), 0.3)
    for item in CATALOG['items']:
        name, slot = item['mesh'], item['slot']
        parts = []
        if slot == 'hair':
            ob = copy(hair, name, rig)
            parts.append(ob)
            for vertex in ob.data.vertices:
                x, y, z = vertex.co
                if name == 'hair_crop':
                    vertex.co.z = 1.62 + (z - 1.62) * 0.6 if z > 1.62 else z
                    if z < 1.5:
                        vertex.co.z = 1.5 + (z - 1.5) * 0.4
                    vertex.co.y *= 0.96
                elif name == 'hair_bob':
                    vertex.co.x *= 1.07
                    if y > 0.015 and z < 1.5:
                        vertex.co.z = max(1.12, z - (1.5 - z) * 0.25)
                elif name in ('hair_ponytail', 'hair_topknot'):
                    vertex.co.x *= 0.98
            hair_mat = ob.data.materials[0]
            if name == 'hair_ponytail':
                parts.append(ellipsoid((0, 0.245, 1.42), (0.095, 0.1, 0.18), hair_mat, rig, body, tree))
                parts.append(ellipsoid((0, 0.29, 1.23), (0.085, 0.085, 0.13), hair_mat, rig, body, tree))
            elif name == 'hair_topknot':
                parts.append(ellipsoid((0, 0.1, 1.7), (0.095, 0.085, 0.095), hair_mat, rig, body, tree))
        elif slot in ('upper', 'lower', 'footwear'):
            ob = copy(bases[slot], name, rig)
            parts.append(ob)
            if slot == 'upper' and name != 'upper_hoodie':
                for vertex in ob.data.vertices:
                    if name == 'upper_shell' and vertex.co.z < 0.85 and abs(vertex.co.x) < 0.21:
                        vertex.co.z -= (0.85 - vertex.co.z) * 0.35
                    if name == 'upper_pockets':
                        vertex.co.x *= 1.035
                        vertex.co.y *= 1.04
                if name in ('upper_zip', 'upper_shell'):
                    parts.append(box((0, -0.161, 0.94), (0.009, 0.012, 0.16), metal, rig, body, tree))
                    parts.append(box((0, -0.17, 0.96), (0.015, 0.012, 0.035), trim, rig, body, tree))
                if name in ('upper_pockets', 'upper_shell'):
                    for sign in (-1, 1):
                        parts.append(box((sign * 0.085, -0.158, 0.93), (0.08, 0.02, 0.09), cloth, rig, body, tree))
                if name == 'upper_track':
                    for sign in (-1, 1):
                        parts.append(box((sign * 0.09, -0.164, 0.96), (0.1, 0.012, 0.024), cloth, rig, body, tree, 'chest'))
                if name == 'upper_pockets':
                    for sign in (-1, 1):
                        parts.append(box((sign * 0.085, -0.175, 0.965), (0.012, 0.01, 0.012), metal, rig, body, tree))
            if slot == 'lower':
                for vertex in ob.data.vertices:
                    if name == 'lower_joggers' and vertex.co.z < 0.4:
                        centre = 0.1 if vertex.co.x > 0 else -0.1
                        vertex.co.x = centre + (vertex.co.x - centre) * 0.82
                        vertex.co.y *= 0.87
                    elif name == 'lower_work':
                        vertex.co.x *= 1.035
                for sign in (-1, 1):
                    leg = 'L' if sign == 1 else 'R'
                    if name == 'lower_cargo':
                        parts.append(box((sign * 0.194, 0.005, 0.51), (0.045, 0.11, 0.12), cloth, rig, body, tree, 'thigh' + leg))
                        parts.append(box((sign * 0.196, 0.005, 0.57), (0.05, 0.12, 0.018), trim, rig, body, tree, 'thigh' + leg))
                    elif name == 'lower_work':
                        parts.append(box((sign * 0.1, -0.085, 0.39), (0.11, 0.025, 0.12), cloth, rig, body, tree))
                    elif name == 'lower_track':
                        for z in (0.23, 0.48, 0.64):
                            parts.append(box((sign * 0.196, 0, z), (0.012, 0.03, 0.16), cloth, rig, body, tree))
            if slot == 'footwear':
                for sign in (-1, 1):
                    foot = 'footL' if sign == 1 else 'footR'
                    if name in ('footwear_high_tops', 'footwear_boots'):
                        parts.append(box((sign * 0.1, 0.018, 0.18), (0.13, 0.12, 0.12), cloth, rig, body, tree))
                    if name == 'footwear_boots':
                        parts.append(box((sign * 0.1, -0.025, 0.04), (0.15, 0.26, 0.065), trim, rig, body, tree, foot))
                    elif name == 'footwear_runners':
                        parts.append(box((sign * 0.1, 0.103, 0.13), (0.045, 0.025, 0.07), cloth, rig, body, tree, foot))
                    elif name == 'footwear_slip_ons':
                        parts.append(box((sign * 0.1, -0.067, 0.125), (0.1, 0.09, 0.024), cloth, rig, body, tree, foot))
        elif name in ('accessory_glasses', 'accessory_headset', 'accessory_backpack'):
            parts.append(copy(accessories[name.removeprefix('accessory_')], name, rig))
        elif name == 'accessory_beanie':
            parts.append(ellipsoid((0, 0.012, 1.575), (0.3, 0.27, 0.145), cloth, rig, body, tree))
            parts.append(ellipsoid((0, 0.04, 1.73), (0.045, 0.045, 0.045), cloth, rig, body, tree))
            parts.append(ring((0, 0.012, 1.53), 0.28, 0.02, cloth, rig, body, tree, 'head'))
        elif name == 'accessory_scarf':
            parts.append(ring((0, 0.01, 1.07), 0.1, 0.03, cloth, rig, body, tree, 'chest'))
            parts.append(box((0.075, -0.14, 0.98), (0.065, 0.1, 0.18), cloth, rig, body, tree, 'chest'))
        join(parts, name, rig)
    for ob in [body, hair, *accessories.values()]:
        bpy.data.objects.remove(ob, do_unlink=True)
    for ob in list(bpy.data.objects):
        if ob.type == 'ARMATURE' and ob is not rig:
            bpy.data.objects.remove(ob, do_unlink=True)
    for ob in bpy.context.scene.objects:
        if ob.type != 'MESH':
            continue
        for slot in ob.material_slots:
            if slot.material:
                base, _, suffix = slot.material.name.rpartition('.')
                if suffix.isdigit() and base in bpy.data.materials:
                    slot.material = bpy.data.materials[base]
    bpy.ops.wm.save_as_mainfile(filepath=OUTPUT, compress=True)
    print('WARDROBE', len(CATALOG['items']), 'items and', len(bases), 'base layers')


main()
