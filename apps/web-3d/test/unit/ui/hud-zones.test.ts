import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  HUD_ZONE_NAMES,
  escapeTarget,
  hasOpenOverlay,
  playerModeOf,
  zoneStates,
  type PlayerMode,
} from '../../../src/ui/hud-zones.ts';
import { NO_ROOM, initialShopState } from '../../../src/state/shop-slice.ts';

const SESSION = { seatId: 'seat-07', endsAt: 60000, offset: 0 };

function shownZones(mode: PlayerMode) {
  return HUD_ZONE_NAMES.filter((zone) => zoneStates(mode)[zone] !== 'hidden');
}

function shopWith({
  seatReady = false,
  seated = null as string | null,
  session = null as typeof SESSION | null,
}) {
  const shop = initialShopState();
  return {
    scene: { ...shop.scene, seatReady },
    seating: { ...NO_ROOM, available: true, seated },
    session,
  };
}

test('đi bộ hiện thẻ trạng thái, gợi ý hành động, thanh ứng dụng và thông báo', () => {
  assert.deepEqual(shownZones('walking'), ['status', 'context-action', 'launcher', 'notices']);
});

test('ngồi máy hiện thanh theo trạng thái thay cho gợi ý hành động', () => {
  assert.deepEqual(shownZones('seated'), ['status', 'launcher', 'state-bar', 'notices']);
});

test('tương tác với đồ vật hiện cả gợi ý hành động và thanh theo trạng thái', () => {
  assert.deepEqual(shownZones('interacting'), [
    'status',
    'context-action',
    'launcher',
    'state-bar',
    'notices',
  ]);
});

test('mọi trạng thái người chơi khai đủ năm vùng, vùng không hiện là ẩn', () => {
  for (const mode of ['walking', 'seated', 'interacting'] as const) {
    const states = zoneStates(mode);
    assert.deepEqual(Object.keys(states).sort(), [...HUD_ZONE_NAMES].sort());
    for (const zone of HUD_ZONE_NAMES) {
      assert.ok(['expanded', 'hidden'].includes(states[zone]), `${mode} ${zone}`);
    }
  }
});

test('thẻ trạng thái, thanh ứng dụng và thông báo hiện ở mọi trạng thái', () => {
  for (const mode of ['walking', 'seated', 'interacting'] as const) {
    for (const zone of ['status', 'launcher', 'notices'] as const) {
      assert.equal(zoneStates(mode)[zone], 'expanded', `${mode} ${zone}`);
    }
  }
});

test('chỉ ngồi máy khi phòng đã cấp ghế, có phiên của đúng ghế và nhân vật đã ngồi xong', () => {
  assert.equal(playerModeOf(shopWith({})), 'walking');
  assert.equal(playerModeOf(shopWith({ seated: 'seat-07', session: SESSION })), 'walking');
  assert.equal(
    playerModeOf(shopWith({ seatReady: true, seated: 'seat-03', session: SESSION })),
    'walking',
  );
  assert.equal(playerModeOf(shopWith({ seatReady: true, seated: 'seat-07' })), 'walking');
  assert.equal(
    playerModeOf(shopWith({ seatReady: true, seated: 'seat-07', session: SESSION })),
    'seated',
  );
});

test('Esc tới lớp nổi trước, không còn lớp nổi mới tới thanh theo trạng thái', () => {
  const seated = zoneStates('seated');
  assert.equal(escapeTarget({ claimed: false, overlayOpen: true, zones: seated }), 'overlay');
  assert.equal(escapeTarget({ claimed: false, overlayOpen: false, zones: seated }), 'state-bar');
});

test('Esc không làm gì khi thanh theo trạng thái đang ẩn', () => {
  assert.equal(
    escapeTarget({ claimed: false, overlayOpen: false, zones: zoneStates('walking') }),
    'none',
  );
});

test('Esc đang được ô nhập hoặc điều khiển khác giữ thì HUD không bắt', () => {
  for (const overlayOpen of [false, true]) {
    assert.equal(escapeTarget({ claimed: true, overlayOpen, zones: zoneStates('seated') }), 'none');
  }
});

test('hộp thoại đang mở hoặc lớp có aria-modal được tính là lớp nổi', () => {
  const rootWith = (match: string | null) => ({
    querySelector: (selector: string) => {
      assert.equal(selector, 'dialog[open], [aria-modal="true"]');
      return match;
    },
  });
  assert.equal(hasOpenOverlay(rootWith('dialog') as unknown as ParentNode), true);
  assert.equal(hasOpenOverlay(rootWith(null) as unknown as ParentNode), false);
});
