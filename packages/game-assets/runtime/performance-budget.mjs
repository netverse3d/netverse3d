export const CITY_PERFORMANCE_BUDGET = Object.freeze({
  cellTriangles: 12000,
  zoneTriangles: 250000,
  zoneCells: 20,
  zoneOverheadTriangles: 10000,
  referenceCell: Object.freeze({
    road: Object.freeze({ count: 1, triangles: 600 }),
    sidewalk: Object.freeze({ count: 2, triangles: 300 }),
    shopfront: Object.freeze({ count: 1, triangles: 600 }),
    storey: Object.freeze({ count: 3, triangles: 1000 }),
    roof: Object.freeze({ count: 1, triangles: 700 }),
    pole: Object.freeze({ count: 0.5, triangles: 900 }),
    wires: Object.freeze({ count: 0.5, triangles: 500 }),
    lamp: Object.freeze({ count: 0.5, triangles: 700 }),
    bin: Object.freeze({ count: 1, triangles: 300 }),
    board: Object.freeze({ count: 1, triangles: 300 }),
    planter: Object.freeze({ count: 1, triangles: 1500 }),
    motorbike: Object.freeze({ count: 0.5, triangles: 1800 }),
    car: Object.freeze({ count: 0.25, triangles: 3000 }),
    roadsign: Object.freeze({ count: 0.25, triangles: 800 }),
    streetlight: Object.freeze({ count: 0.25, triangles: 1200 }),
    camera: Object.freeze({ count: 0.25, triangles: 1200 }),
    cart: Object.freeze({ count: 0.1, triangles: 3500 }),
    landmark: Object.freeze({ count: 0.1, triangles: 2500 }),
    signal: Object.freeze({ count: 0.1, triangles: 1500 }),
    walk: Object.freeze({ count: 0.1, triangles: 1000 }),
    tower: Object.freeze({ count: 0.03, triangles: 1600 }),
  }),
});

export function referenceCellTriangles(budget = CITY_PERFORMANCE_BUDGET) {
  return Object.values(budget.referenceCell).reduce(
    (total, entry) => total + entry.count * entry.triangles,
    0,
  );
}

export function referenceZoneTriangles(budget = CITY_PERFORMANCE_BUDGET) {
  return referenceCellTriangles(budget) * budget.zoneCells + budget.zoneOverheadTriangles;
}
