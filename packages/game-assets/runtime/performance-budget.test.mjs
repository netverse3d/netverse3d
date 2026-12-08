import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CITY_PERFORMANCE_BUDGET,
  referenceCellTriangles,
  referenceZoneTriangles,
} from './performance-budget.mjs';

test('ngân sách ô tham chiếu chứa đủ loại thành phần của thành phố', () => {
  assert.deepEqual(Object.keys(CITY_PERFORMANCE_BUDGET.referenceCell), [
    'road',
    'sidewalk',
    'shopfront',
    'storey',
    'roof',
    'pole',
    'wires',
    'lamp',
    'bin',
    'board',
    'planter',
    'motorbike',
    'car',
    'roadsign',
    'streetlight',
    'camera',
    'cart',
    'landmark',
    'signal',
    'walk',
    'tower',
  ]);
});

test('phép tính ô và khu không vượt ngân sách đã chốt', () => {
  assert.equal(referenceCellTriangles(), 11998);
  assert.equal(referenceZoneTriangles(), 249960);
  assert.ok(referenceCellTriangles() <= CITY_PERFORMANCE_BUDGET.cellTriangles);
  assert.ok(referenceZoneTriangles() <= CITY_PERFORMANCE_BUDGET.zoneTriangles);
});
