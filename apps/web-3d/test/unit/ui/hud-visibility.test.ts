import assert from 'node:assert/strict';
import test from 'node:test';
import { effectiveHudZones, nextHudZoneState, sceneTap } from '../../../src/ui/hud-visibility.ts';
import { zoneStates } from '../../../src/ui/hud-zones.ts';
import { createAppSettingsCatalog, defaultSettingValues } from '../../../src/settings/catalog.ts';

test('launcher mặc định thu gọn ở màn hẹp và mở rộng ở màn rộng', () => {
  assert.equal(defaultSettingValues(createAppSettingsCatalog(true))['hud.launcher'], 'compact');
  assert.equal(defaultSettingValues(createAppSettingsCatalog(false))['hud.launcher'], 'expanded');
});

test('thu gọn và mở lại vùng không khoá, vùng có điều kiện khoá vẫn hiện', () => {
  assert.equal(nextHudZoneState('expanded', false), 'compact');
  assert.equal(nextHudZoneState('compact', false), 'hidden');
  assert.equal(nextHudZoneState('hidden', false), 'expanded');
  assert.equal(nextHudZoneState('compact', true), 'expanded');
  const visible = effectiveHudZones(zoneStates('interacting'), {
    preferences: { 'state-bar': 'hidden', 'context-action': 'hidden', notices: 'hidden' },
    hidden: true,
    hasAction: true,
    hasSession: true,
    hasErrors: true,
  });
  assert.deepEqual(visible, {
    status: 'hidden',
    launcher: 'hidden',
    'context-action': 'compact',
    'state-bar': 'compact',
    notices: 'compact',
  });
});

test('ẩn riêng gợi ý hoặc phiên thuê vẫn giữ nội dung bắt buộc khi điều kiện khoá còn đúng', () => {
  const visibility = {
    preferences: { 'context-action': 'hidden', 'state-bar': 'hidden' } as const,
    hidden: false,
    hasAction: true,
    hasSession: true,
    hasErrors: false,
  };
  const locked = effectiveHudZones(zoneStates('interacting'), visibility);
  assert.equal(locked['context-action'], 'compact');
  assert.equal(locked['state-bar'], 'compact');
  const unlocked = effectiveHudZones(zoneStates('walking'), {
    ...visibility,
    hasAction: false,
    hasSession: false,
  });
  assert.equal(unlocked['context-action'], 'hidden');
  assert.equal(unlocked['state-bar'], 'hidden');
});

test('gỡ ẩn toàn bộ giữ lựa chọn từng vùng và thông báo ưu tiên', () => {
  const visible = effectiveHudZones(zoneStates('walking'), {
    preferences: { status: 'compact', launcher: 'expanded', notices: 'hidden' },
    hidden: false,
    hasAction: false,
    hasSession: false,
    hasErrors: true,
  });
  assert.deepEqual(visible, {
    status: 'compact',
    launcher: 'expanded',
    'context-action': 'hidden',
    'state-bar': 'hidden',
    notices: 'compact',
  });
});

test('chạm đúng con trỏ hiện HUD, kéo trở lại điểm đầu vẫn là kéo', () => {
  const down = { id: 1, x: 20, y: 40, moved: false };
  assert.equal(sceneTap(down, 1, 20, 40), true);
  assert.equal(sceneTap(down, 2, 20, 40), false);
  assert.equal(sceneTap(down, 1, 21, 40), false);
  assert.equal(sceneTap({ ...down, moved: true }, 1, 20, 40), false);
});
