import { kitByName } from '../../runtime/model-source.mjs';
import { CITY_PERFORMANCE_BUDGET } from '../../runtime/performance-budget.mjs';
import { triangleCount } from './studio.mjs';

export function componentHref(sections, file, part) {
  const section = sections.find((item) => item.kits?.includes(file));
  if (!section?.href) throw new RangeError(`No catalog entry for ${file}/${part}`);
  const [path, query = ''] = section.href.split('?');
  const params = new URLSearchParams(query);
  params.set('kit', file);
  params.set('q', part);
  return `${path}?${params}`;
}

export function cityStatistics(handle, map, { config, sections, models }) {
  const rows = new Map();
  for (const { kit, part, slot } of handle.placements) {
    const key = JSON.stringify([kit, part]);
    if (!rows.has(key)) {
      const spec = kitByName(config, kit);
      const source = models.get(kit)?.scene.getObjectByName(part);
      if (!source || !spec) throw new RangeError(`Missing statistics source ${kit}/${part}`);
      const triangles = triangleCount(source);
      if (!Number.isInteger(triangles) || triangles <= 0)
        throw new RangeError(`Invalid triangle count for ${kit}/${part}`);
      rows.set(key, {
        kit,
        file: spec.file,
        part,
        slot,
        count: 0,
        triangles,
        href: componentHref(sections, spec.file, part),
      });
    }
    rows.get(key).count += 1;
  }
  const components = [...rows.values()].map((row) => ({
    ...row,
    totalTriangles: row.count * row.triangles,
  }));
  const triangles = components.reduce((sum, row) => sum + row.totalTriangles, 0);
  const districtCount = map.districts.length;
  return {
    components,
    placements: handle.placements.length,
    triangles,
    pending: handle.pendingPlacements.map((item) => ({ ...item })),
    budget: {
      perDistrict: CITY_PERFORMANCE_BUDGET.zoneTriangles,
      districts: districtCount,
      total: CITY_PERFORMANCE_BUDGET.zoneTriangles * districtCount,
    },
  };
}

export function citySelection(search, maps) {
  const params = new URLSearchParams(search);
  return {
    mapId: params.get('map') ?? maps[0].id,
    view: params.get('view') === 'walk' ? 'walk' : 'top',
  };
}
