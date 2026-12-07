import assert from 'node:assert/strict';
import { test } from 'node:test';
import { configureStore } from '@reduxjs/toolkit';
import { planGroupReset } from '../../../src/settings/group-reset.ts';
import { createSettingsSlice } from '../../../src/settings/settings-slice.ts';
import { FIXTURE_CATALOG } from './fixture.ts';

function openGame() {
  const settings = createSettingsSlice(FIXTURE_CATALOG);
  const store = configureStore({
    reducer: { [settings.slice.reducerPath]: settings.slice.reducer },
  });
  return { store, settings };
}

test('khôi phục nhóm liệt kê từng mục đổi với giá trị hiện tại và mặc định', () => {
  const { store, settings } = openGame();
  store.dispatch(settings.changeSetting('graphics.level', 'high'));
  store.dispatch(settings.changeSetting('audio.volume', 0.2));

  const reset = planGroupReset(
    FIXTURE_CATALOG,
    settings.selectSettingValues(store.getState()),
    'graphics',
  );

  assert.deepEqual(reset.changes, [{ key: 'graphics.level', current: 'high', default: 'medium' }]);
  assert.deepEqual(reset.defaults, { 'graphics.level': 'medium' });
  assert.deepEqual(reset.snapshot, { 'graphics.level': 'high' });
});

test('áp khôi phục nhóm chỉ đổi mục trong nhóm, hoàn tác trả lại toàn bộ giá trị cũ', () => {
  const { store, settings } = openGame();
  store.dispatch(settings.changeSetting('graphics.level', 'low'));
  store.dispatch(settings.changeSetting('graphics.bloom', false));
  store.dispatch(settings.changeSetting('audio.volume', 0.2));
  const before = settings.selectSettingValues(store.getState());

  const reset = planGroupReset(FIXTURE_CATALOG, before, 'graphics');
  assert.equal(reset.changes.length, 2);

  store.dispatch(settings.slice.actions.settingsRestored(reset.defaults));
  assert.equal(settings.selectSettingValue(store.getState(), 'graphics.level'), 'medium');
  assert.equal(settings.selectSettingValue(store.getState(), 'graphics.bloom'), true);
  assert.equal(settings.selectSettingValue(store.getState(), 'audio.volume'), 0.2);

  store.dispatch(settings.slice.actions.settingsRestored(reset.snapshot));
  assert.deepEqual(settings.selectSettingValues(store.getState()), before);
});

test('nhóm đã ở mặc định thì danh sách thay đổi rỗng', () => {
  const { store, settings } = openGame();
  store.dispatch(settings.changeSetting('audio.volume', 0.2));

  const reset = planGroupReset(
    FIXTURE_CATALOG,
    settings.selectSettingValues(store.getState()),
    'graphics',
  );
  assert.deepEqual(reset.changes, []);
  assert.deepEqual(reset.defaults, {});
  assert.deepEqual(reset.snapshot, {});
});

test('nhóm không có trong sổ thì danh sách thay đổi rỗng', () => {
  const { store, settings } = openGame();
  const reset = planGroupReset(
    FIXTURE_CATALOG,
    settings.selectSettingValues(store.getState()),
    'missing',
  );
  assert.deepEqual(reset.changes, []);
});
