import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultSettingValues } from '../../../src/settings/catalog.ts';
import {
  browserSettingsStorage,
  readDeviceSettings,
  settingStorageKey,
  writeDeviceSetting,
} from '../../../src/settings/storage.ts';
import { BlockedStorage, FIXTURE_CATALOG, MemoryStorage } from './fixture.ts';

function stored(area: MemoryStorage, key: string, version: number, value: unknown) {
  area.setItem(settingStorageKey(key), JSON.stringify({ version, value }));
}

test('kho trống thì mọi mục dùng mặc định', () => {
  const values = readDeviceSettings(FIXTURE_CATALOG, new MemoryStorage());
  assert.deepEqual(values, defaultSettingValues(FIXTURE_CATALOG));
});

test('giá trị ghi rồi đọc lại đúng như đã ghi', () => {
  const area = new MemoryStorage();
  writeDeviceSetting(FIXTURE_CATALOG, area, 'graphics.level', 'high');
  writeDeviceSetting(FIXTURE_CATALOG, area, 'audio.volume', 0.25);

  const values = readDeviceSettings(FIXTURE_CATALOG, area);
  assert.equal(values['graphics.level'], 'high');
  assert.equal(values['audio.volume'], 0.25);
  assert.equal(values['graphics.bloom'], true);
});

test('giá trị lưu hỏng chỉ làm mục đó về mặc định', () => {
  const area = new MemoryStorage();
  area.setItem(settingStorageKey('graphics.level'), '{not json');
  stored(area, 'audio.volume', FIXTURE_CATALOG.version, 0.1);

  const values = readDeviceSettings(FIXTURE_CATALOG, area);
  assert.equal(values['graphics.level'], 'medium');
  assert.equal(values['audio.volume'], 0.1);
});

test('giá trị lưu sai kiểu chỉ làm mục đó về mặc định', () => {
  const area = new MemoryStorage();
  stored(area, 'graphics.bloom', FIXTURE_CATALOG.version, 'yes');
  area.setItem(settingStorageKey('audio.channels'), JSON.stringify(4));
  stored(area, 'graphics.level', FIXTURE_CATALOG.version, 'low');

  const values = readDeviceSettings(FIXTURE_CATALOG, area);
  assert.equal(values['graphics.bloom'], true);
  assert.equal(values['audio.channels'], 2);
  assert.equal(values['graphics.level'], 'low');
});

test('giá trị lưu ngoài giá trị cho phép chỉ làm mục đó về mặc định', () => {
  const area = new MemoryStorage();
  stored(area, 'graphics.level', FIXTURE_CATALOG.version, 'ultra');
  stored(area, 'audio.volume', FIXTURE_CATALOG.version, 3);
  stored(area, 'audio.channels', FIXTURE_CATALOG.version, 6);

  const values = readDeviceSettings(FIXTURE_CATALOG, area);
  assert.equal(values['graphics.level'], 'medium');
  assert.equal(values['audio.volume'], 0.8);
  assert.equal(values['audio.channels'], 6);
});

test('giá trị lưu ở phiên bản sổ khác chỉ làm mục đó về mặc định', () => {
  const area = new MemoryStorage();
  stored(area, 'graphics.level', FIXTURE_CATALOG.version - 1, 'high');
  stored(area, 'graphics.bloom', FIXTURE_CATALOG.version, false);

  const values = readDeviceSettings(FIXTURE_CATALOG, area);
  assert.equal(values['graphics.level'], 'medium');
  assert.equal(values['graphics.bloom'], false);
});

test('mục lưu theo tài khoản không đọc và không ghi trên trình duyệt', () => {
  const area = new MemoryStorage();
  stored(area, 'privacy.visible', FIXTURE_CATALOG.version, false);
  const planted = area.getItem(settingStorageKey('privacy.visible'));

  assert.equal(readDeviceSettings(FIXTURE_CATALOG, area)['privacy.visible'], true);
  assert.equal(writeDeviceSetting(FIXTURE_CATALOG, area, 'privacy.visible', true), false);
  assert.equal(area.getItem(settingStorageKey('privacy.visible')), planted);
});

test('không ghi giá trị ngoài giá trị cho phép hoặc mục không có trong sổ', () => {
  const area = new MemoryStorage();
  assert.equal(writeDeviceSetting(FIXTURE_CATALOG, area, 'graphics.level', 'ultra'), false);
  assert.equal(writeDeviceSetting(FIXTURE_CATALOG, area, 'unknown.key', true), false);
  assert.equal(area.entries.size, 0);
});

test('trình duyệt chặn lưu trữ thì đọc ra mặc định và ghi không ném lỗi', () => {
  const area = new BlockedStorage();
  assert.deepEqual(
    readDeviceSettings(FIXTURE_CATALOG, area),
    defaultSettingValues(FIXTURE_CATALOG),
  );
  assert.doesNotThrow(() => writeDeviceSetting(FIXTURE_CATALOG, area, 'graphics.level', 'low'));
  assert.equal(writeDeviceSetting(FIXTURE_CATALOG, area, 'graphics.level', 'low'), false);
});

test('không có kho lưu thì đọc ra mặc định', () => {
  assert.deepEqual(
    readDeviceSettings(FIXTURE_CATALOG, null),
    defaultSettingValues(FIXTURE_CATALOG),
  );
  assert.equal(writeDeviceSetting(FIXTURE_CATALOG, null, 'graphics.level', 'low'), false);
});

test('truy cập localStorage ném lỗi thì không có kho lưu', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('SecurityError');
    },
  });
  try {
    assert.equal(browserSettingsStorage(), null);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('có localStorage thì dùng nó làm kho lưu', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const area = new MemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: area });
  try {
    assert.equal(browserSettingsStorage(), area);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
