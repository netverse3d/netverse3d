from mathutils import Vector


def facade_box(part, center, size, row, radius=0, low=False, rot=None, front=1, caps=True):
    x, y, z = center
    width, depth, height = size
    edge = min(radius, width / 4, depth / 2, height / 4) if not low else 0
    origin = Vector((x, y, z))
    face_y = front * depth / 2
    rear_y = -front * depth / 2

    def ring(hw, hh, plane):
        return [Vector((dx, plane, dz))
                for dx, dz in ((-hw, -hh), (-hw, hh), (hw, hh), (hw, -hh))]

    outer = ring(width / 2, height / 2, face_y - front * edge)
    inner = ring(width / 2 - edge, height / 2 - edge, face_y)
    back = ring(width / 2, height / 2, rear_y)

    def polygon(points):
        if front < 0:
            points = list(reversed(points))
        part.poly([(rot @ point if rot is not None else point) + origin for point in points], row)

    polygon(inner)
    for index in range(4):
        next_index = (index + 1) % 4
        if edge:
            polygon([outer[index], outer[next_index], inner[next_index], inner[index]])
        if caps and (not low or depth > 0.9):
            polygon([back[index], back[next_index], outer[next_index], outer[index]])


def remove_floor_bottoms(part, low=False):
    from hero_kit import ALL_ROWS
    import bmesh

    part.bm.normal_update()
    hidden = [face for face in part.bm.faces
              if face[part.row_layer] == ALL_ROWS.index('floor') and face.normal.z < (0.99 if low else -0.99)]
    bmesh.ops.delete(part.bm, geom=hidden, context='FACES')
