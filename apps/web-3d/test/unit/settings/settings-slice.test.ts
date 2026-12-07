import assert from 'node:assert/strict';
import { test } from 'node:test';
import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { defaultSettingValues } from '../../../src/settings/catalog.ts';
import {
  connectSettingsStorage,
  createSettingsSlice,
} from '../../../src/settings/settings-slice.ts';
import { readDeviceSettings, settingStorageKey } from '../../../src/settings/storage.ts';
import { BlockedStorage, FIXTURE_CATALOG, MemoryStorage } from './fixture.ts';
import type { SettingsStorageArea } from '../../../src/settings/storage.ts';

function openGame(area: SettingsStorageArea | null) {
  const settings = createSettingsSlice(FIXTURE_CATALOG, readDeviceSettings(FIXTURE_CATALOG, area));
  const listener = createListenerMiddleware();
  const store = configureStore({
    reducer: { [settings.slice.reducerPath]: settings.slice.reducer },
    middleware: (defaults) => defaults().prepend(listener.middleware),
  });
  connectSettingsStorage(listener, settings, area);
  return { store, settings };
}

test('bộ chọn đọc giá trị mặc định khi chưa đổi', () => {
  const { store, settings } = openGame(new MemoryStorage());
  assert.equal(settings.selectSettingValue(store.getState(), 'graphics.level'), 'medium');
  assert.equal(settings.selectSettingValue(store.getState(), 'graphics.bloom'), true);
});

test('hàm đổi giá trị cập nhật đúng mục được đổi', () => {
  const { store, settings } = openGame(new MemoryStorage());
  store.dispatch(settings.changeSetting('graphics.level', 'low'));
  assert.equal(settings.selectSettingValue(store.getState(), 'graphics.level'), 'low');
});

test('đổi một mục không đổi giá trị bộ chọn của mục khác', () => {
  const { store, settings } = openGame(new MemoryStorage());
  const before = store.getState();
  store.dispatch(settings.changeSetting('graphics.level', 'high'));
  const after = store.getState();

  assert.notEqual(before, after);
  assert.ok(
    Object.is(
      settings.selectSettingValue(before, 'audio.volume'),
      settings.selectSettingValue(after, 'audio.volume'),
    ),
  );
});

test('giá trị ngoài giá trị cho phép hoặc mục lạ bị bỏ qua', () => {
  const { store, settings } = openGame(new MemoryStorage());
  const before = store.getState();
  store.dispatch(settings.slice.actions.settingChanged({ key: 'graphics.level', value: 'ultra' }));
  store.dispatch(settings.slice.actions.settingChanged({ key: 'unknown.key', value: true }));
  assert.equal(store.getState(), before);
});

test('mục device giữ giá trị sau khi tải lại trang', () => {
  const area = new MemoryStorage();
  const first = openGame(area);
  first.store.dispatch(first.settings.changeSetting('graphics.level', 'high'));
  first.store.dispatch(first.settings.changeSetting('audio.channels', 6));

  const reloaded = openGame(area);
  assert.equal(
    reloaded.settings.selectSettingValue(reloaded.store.getState(), 'graphics.level'),
    'high',
  );
  assert.equal(
    reloaded.settings.selectSettingValue(reloaded.store.getState(), 'audio.channels'),
    6,
  );
  assert.equal(
    reloaded.settings.selectSettingValue(reloaded.store.getState(), 'graphics.bloom'),
    true,
  );
});

test('mục account đổi được trong phiên nhưng không lưu trên trình duyệt', () => {
  const area = new MemoryStorage();
  const { store, settings } = openGame(area);
  store.dispatch(settings.changeSetting('privacy.visible', false));

  assert.equal(settings.selectSettingValue(store.getState(), 'privacy.visible'), false);
  assert.equal(area.getItem(settingStorageKey('privacy.visible')), null);
});

test('trình duyệt chặn lưu trữ thì sổ chạy với mặc định và đổi giá trị không ném lỗi', () => {
  const { store, settings } = openGame(new BlockedStorage());
  assert.deepEqual(
    settings.selectSettingValues(store.getState()),
    defaultSettingValues(FIXTURE_CATALOG),
  );
  assert.doesNotThrow(() => store.dispatch(settings.changeSetting('graphics.level', 'low')));
  assert.equal(settings.selectSettingValue(store.getState(), 'graphics.level'), 'low');
});

test('không có kho lưu thì sổ vẫn chạy', () => {
  const { store, settings } = openGame(null);
  store.dispatch(settings.changeSetting('graphics.bloom', false));
  assert.equal(settings.selectSettingValue(store.getState(), 'graphics.bloom'), false);
});
