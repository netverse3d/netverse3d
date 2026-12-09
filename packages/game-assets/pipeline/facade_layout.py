import math


STYLES = ('curtain', 'punched', 'fins')
FACADE_EXAMPLES = (
    {'variant': 'a', 'style': 'curtain', 'seed': 37, 'frame_depth': 0.06},
    {'variant': 'b', 'style': 'punched', 'seed': 59, 'frame_depth': 0.3},
    {'variant': 'c', 'style': 'fins', 'seed': 83, 'frame_depth': 0.12, 'fin_projection': 0.3},
)


def cell_hash(seed, index):
    value = (seed ^ ((index + 1) * 0x9E3779B9)) & 0xFFFFFFFF
    value = ((value ^ (value >> 16)) * 0x85EBCA6B) & 0xFFFFFFFF
    value = ((value ^ (value >> 13)) * 0xC2B2AE35) & 0xFFFFFFFF
    return (value ^ (value >> 16)) & 0xFFFFFFFF


def facade_margin(width, height):
    return min(0.08, width / 12, height / 12)


def facade_layout(width, height, columns, rows, style='curtain', seed=17, lit_ratio=1 / 3):
    if any(not isinstance(value, (int, float)) or not math.isfinite(value) or value <= 0
           for value in (width, height)):
        raise ValueError('Facade dimensions must be finite and positive')
    if any(type(value) is not int or not 1 <= value <= limit
           for value, limit in ((columns, 64), (rows, 128))):
        raise ValueError('Facade grid counts must be integers within 64 columns and 128 rows')
    if style not in STYLES or type(seed) is not int:
        raise ValueError('Unknown facade style or invalid seed')
    if not isinstance(lit_ratio, (int, float)) or not math.isfinite(lit_ratio) or not 0 <= lit_ratio <= 1:
        raise ValueError('Window ratio must be between zero and one')
    margin = facade_margin(width, height)
    pitch_x = (width - 2 * margin) / columns
    pitch_z = (height - 2 * margin) / rows
    fraction_x, fraction_z = (0.68, 0.72) if style == 'punched' else (0.9, 0.9)
    scores = [cell_hash(seed, index) for index in range(columns * rows)]
    ordered = sorted(range(len(scores)), key=lambda index: (scores[index], index))
    rank = {index: position for position, index in enumerate(ordered)}
    lit_count = math.floor(len(scores) * lit_ratio + 0.5)
    cells = []
    for row in range(rows):
        for column in range(columns):
            index = row * columns + column
            x = -width / 2 + margin + (column + 0.5) * pitch_x
            z = margin + (row + 0.5) * pitch_z
            cells.append({
                'column': column, 'row': row,
                'rect': [x - pitch_x * fraction_x / 2, z - pitch_z * fraction_z / 2,
                         x + pitch_x * fraction_x / 2, z + pitch_z * fraction_z / 2],
                'lit': rank[index] < lit_count,
                'warm': rank[index] % 12 == 0 and (len(scores) >= 6 or seed % 4 == 1),
                'score': min(1, (rank[index] + 0.5) / len(scores) / (3 * lit_ratio)) if lit_ratio else 1,
                'key': 0.04 + 0.92 * ((scores[index] >> 8) & 0xFFFF) / 0xFFFF,
            })
    return {'width': width, 'height': height, 'columns': columns, 'rows': rows,
            'style': style, 'seed': seed, 'lit_ratio': lit_ratio, 'cells': cells}


def mask_sample(layout, x, z):
    margin = min(0.08, layout['width'] / 12, layout['height'] / 12)
    pitch_x = (layout['width'] - 2 * margin) / layout['columns']
    pitch_z = (layout['height'] - 2 * margin) / layout['rows']
    column = (x + layout['width'] / 2 - margin) / pitch_x
    row = (z - margin) / pitch_z
    columns = range(max(0, math.floor(column - 0.035 / pitch_x)),
                    min(layout['columns'] - 1, math.floor(column + 0.035 / pitch_x)) + 1)
    rows = range(max(0, math.floor(row - 0.035 / pitch_z)),
                 min(layout['rows'] - 1, math.floor(row + 0.035 / pitch_z)) + 1)
    candidates = (layout['cells'][r * layout['columns'] + c] for r in rows for c in columns)
    for cell in candidates:
        x0, z0, x1, z1 = cell['rect']
        if x0 < x < x1 and z0 < z < z1:
            return {'glass': True, 'lit': cell['lit'], 'score': cell['score'], 'key': cell['key'],
                    'row': 'warm_lamp' if cell['warm'] else 'soft'}
        if x0 - 0.035 < x < x1 + 0.035 and z0 - 0.035 < z < z1 + 0.035:
            return {'glass': False, 'lit': False, 'score': 0, 'key': 0.5, 'row': 'metal'}
    return {'glass': False, 'lit': False, 'score': 0, 'key': 0.5,
            'row': 'wall' if layout['style'] == 'punched' else 'metal'}


def check_distinct_examples(examples, width=4, height=8, columns=3, rows=4):
    seen = {}
    for example in examples:
        if example['seed'] in seen:
            raise ValueError('Facade examples share a seed: ' + example['variant'])
        layout = facade_layout(width, height, columns, rows, example['style'], example['seed'])
        lit = tuple(cell['lit'] for cell in layout['cells'])
        if lit in seen.values():
            raise ValueError('Facade examples share a lit layout: ' + example['variant'])
        seen[example['seed']] = lit
