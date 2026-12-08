import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SETTINGS_CATALOG, findSetting } from '../../../src/settings/catalog.ts';
import { appSettings } from '../../../src/settings/app-settings.ts';
import {
  QUALITY_SETTING,
  connectQualitySetting,
  resolveQuality,
  selectQualityChoice,
} from '../../../src/settings/quality.ts';
import { qualityRequested, type QualityLevel } from '../../../src/state/shop-slice.ts';
import { createAppStore } from '../../../src/state/store.ts';
import { settingStorageKey } from '../../../src/settings/storage.ts';
import { MemoryStorage } from './fixture.ts';

const { settingChanged, settingsRestored } = appSettings.slice.actions;

function watchQuality(detected: QualityLevel, area = new MemoryStorage()) {
  const { store, listener } = createAppStore({ settingsArea: area });
  const requested: QualityLevel[] = [];
  let detections = 0;
  connectQualitySetting(listener, () => {
    detections += 1;
    return detected;
  });
  listener.startListening({
    actionCreator: qualityRequested,
    effect: (action) => {
      requested.push(action.payload);
    },
  });
  return { store, area, requested, detections: () => detections };
}

test('mức chất lượng nằm ở nhóm Đồ hoạ, lưu trên thiết bị, mặc định Tự động', () => {
  const quality = findSetting(SETTINGS_CATALOG, QUALITY_SETTING);
  assert.ok(quality);
  assert.equal(quality.group, 'graphics');
  assert.equal(quality.storage, 'device');
  assert.equal(quality.kind, 'choice');
  assert.equal(quality.default, 'auto');
  assert.deepEqual(quality.kind === 'choice' && quality.options, ['auto', 'low', 'medium', 'high']);
});

test('Tự động dùng mức tự chọn theo máy, mức khác dùng đúng mức đã chọn', () => {
  assert.equal(
    resolveQuality('auto', () => 'high'),
    'high',
  );
  for (const level of ['low', 'medium', 'high'] as const) {
    assert.equal(
      resolveQuality(level, () => assert.fail('không được tự chọn khi người chơi đã chọn mức')),
      level,
    );
  }
});

test('chưa từng chọn thì giá trị là Tự động, không ghi đè mức tự chọn theo máy', () => {
  const { store } = createAppStore({ settingsArea: new MemoryStorage() });
  assert.equal(selectQualityChoice(store.getState()), 'auto');
  assert.equal(
    resolveQuality(selectQualityChoice(store.getState()), () => 'low'),
    'low',
  );
});

test('đổi mức trong Cài đặt gửi đúng hành động qualityRequested', () => {
  const { store, requested } = watchQuality('medium');
  store.dispatch(settingChanged({ key: QUALITY_SETTING, value: 'high' }));
  store.dispatch(settingChanged({ key: QUALITY_SETTING, value: 'low' }));
  assert.deepEqual(requested, ['high', 'low']);
});

test('chọn lại Tự động thì cảnh về mức tự chọn theo máy', () => {
  const { store, requested, detections } = watchQuality('medium');
  store.dispatch(settingChanged({ key: QUALITY_SETTING, value: 'high' }));
  store.dispatch(settingChanged({ key: QUALITY_SETTING, value: 'auto' }));
  assert.deepEqual(requested, ['high', 'medium']);
  assert.equal(detections(), 1);
});

test('đổi sang giá trị như cũ hoặc ngoài lựa chọn thì không dựng lại cảnh', () => {
  const { store, requested } = watchQuality('medium');
  store.dispatch(settingChanged({ key: QUALITY_SETTING, value: 'auto' }));
  store.dispatch(settingChanged({ key: QUALITY_SETTING, value: 'ultra' }));
  assert.deepEqual(requested, []);
});

test('mức đã chọn còn sau khi tải lại trang trên cùng thiết bị', () => {
  const area = new MemoryStorage();
  const first = createAppStore({ settingsArea: area }).store;
  first.dispatch(settingChanged({ key: QUALITY_SETTING, value: 'low' }));
  assert.equal(
    JSON.parse(area.getItem(settingStorageKey(QUALITY_SETTING)) ?? 'null')?.value,
    'low',
  );
  const reloaded = createAppStore({ settingsArea: area }).store;
  assert.equal(selectQualityChoice(reloaded.getState()), 'low');
});

test('giá trị lưu hỏng hoặc của phiên bản sổ khác thì về Tự động', () => {
  for (const raw of [
    '{',
    JSON.stringify({ version: 99, value: 'high' }),
    JSON.stringify({ version: SETTINGS_CATALOG.version, value: 'ultra' }),
  ]) {
    const area = new MemoryStorage();
    area.setItem(settingStorageKey(QUALITY_SETTING), raw);
    const { store } = createAppStore({ settingsArea: area });
    assert.equal(selectQualityChoice(store.getState()), 'auto', raw);
  }
});

test('khôi phục rồi hoàn tác trả mức chất lượng và gửi lại hành động tương ứng', () => {
  const { store, requested, area } = watchQuality('medium');
  store.dispatch(settingChanged({ key: QUALITY_SETTING, value: 'high' }));
  store.dispatch(settingsRestored({ [QUALITY_SETTING]: 'auto' }));
  assert.equal(selectQualityChoice(store.getState()), 'auto');
  store.dispatch(settingsRestored({ [QUALITY_SETTING]: 'high' }));
  assert.deepEqual(requested, ['high', 'medium', 'high']);
  assert.equal(
    JSON.parse(area.getItem(settingStorageKey(QUALITY_SETTING)) ?? 'null')?.value,
    'high',
  );
});
