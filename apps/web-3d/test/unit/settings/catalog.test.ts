import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  defaultSettingValues,
  defineCatalog,
  isAllowedSettingValue,
} from '../../../src/settings/catalog.ts';
import { FIXTURE_CATALOG } from './fixture.ts';

const BASE = {
  group: 'graphics',
  storage: 'device',
  apply: 'immediate',
  label: 'settings.test.label',
  description: 'settings.test.description',
} as const;

test('khai một mục mới chỉ cần thêm khai báo vào sổ là có giá trị mặc định', () => {
  const catalog = defineCatalog(1, [
    ...FIXTURE_CATALOG.settings,
    { ...BASE, key: 'graphics.shadows', kind: 'toggle', default: false },
  ]);

  assert.equal(defaultSettingValues(catalog)['graphics.shadows'], false);
  assert.equal(defaultSettingValues(catalog)['graphics.level'], 'medium');
});

test('khai hai mục trùng khoá thì sổ từ chối', () => {
  assert.throws(
    () =>
      defineCatalog(1, [
        { ...BASE, key: 'graphics.shadows', kind: 'toggle', default: false },
        { ...BASE, key: 'graphics.shadows', kind: 'toggle', default: true },
      ]),
    /graphics\.shadows/,
  );
});

test('mặc định nằm ngoài giá trị cho phép thì sổ từ chối', () => {
  assert.throws(
    () =>
      defineCatalog(1, [
        {
          ...BASE,
          key: 'graphics.level',
          kind: 'choice',
          options: ['low', 'high'],
          default: 'ultra',
        },
      ]),
    /graphics\.level/,
  );
  assert.throws(
    () =>
      defineCatalog(1, [
        { ...BASE, key: 'audio.channels', kind: 'integer', min: 1, max: 8, step: 1, default: 9 },
      ]),
    /audio\.channels/,
  );
});

test('phiên bản sổ phải là số nguyên dương', () => {
  assert.throws(() => defineCatalog(0, []), /version/);
  assert.throws(() => defineCatalog(1.5, []), /version/);
});

test('kiểm giá trị theo kiểu của mục', () => {
  const [level, bloom, volume, channels] = FIXTURE_CATALOG.settings;
  assert.ok(level && bloom && volume && channels);

  assert.equal(isAllowedSettingValue(level, 'high'), true);
  assert.equal(isAllowedSettingValue(level, 'ultra'), false);
  assert.equal(isAllowedSettingValue(bloom, false), true);
  assert.equal(isAllowedSettingValue(bloom, 'false'), false);
  assert.equal(isAllowedSettingValue(volume, 0.35), true);
  assert.equal(isAllowedSettingValue(volume, 1.2), false);
  assert.equal(isAllowedSettingValue(volume, Number.NaN), false);
  assert.equal(isAllowedSettingValue(channels, 4), true);
  assert.equal(isAllowedSettingValue(channels, 2.5), false);
  assert.equal(isAllowedSettingValue(channels, 0), false);
});
