import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  errorRaised,
  initialShopState,
  isQualityLevel,
  nearbyActionChanged,
  nearbySeatOf,
  qualityRequested,
  rentalConfirmationRequested,
  recipeRequested,
  sceneChanged,
  seatingChanged,
  useRequested,
  statsReported,
  shopSlice,
} from './shop-slice.ts';
import { createAppStore } from './store.ts';

const SIT_AT_1 = { id: 'seat:seat-1', target: 'seat-1', label: 'sit', key: 'KeyE' } as const;
const SIT_AT_3 = { id: 'seat:seat-3', target: 'seat-3', label: 'sit', key: 'KeyE' } as const;

test('số đo và trạng thái cảnh vào kho thành ảnh chụp mới, tuần tự hoá được', () => {
  const { store } = createAppStore();
  const before = store.getState().shop;
  store.dispatch(statsReported({ fps: 60, calls: 24, triangles: 1000 }));
  store.dispatch(sceneChanged({ ...before.scene, ready: true, frames: 1 }));
  const after = store.getState().shop;
  assert.notEqual(after, before);
  assert.equal(after.stats.fps, 60);
  assert.equal(after.scene.ready, true);
  assert.equal(after.scene.recipeId, before.scene.recipeId);
  assert.deepEqual(JSON.parse(JSON.stringify(after)), after);
});

test('lệnh từ giao diện không đổi kho, lớp ứng dụng nhận qua listener', () => {
  const { store, listener } = createAppStore();
  const received: string[] = [];
  const stop = listener.startListening({
    actionCreator: recipeRequested,
    effect: (action) => {
      received.push(action.payload);
    },
  });
  const before = store.getState().shop;
  store.dispatch(recipeRequested('cam-retro'));
  store.dispatch(qualityRequested('high'));
  assert.equal(store.getState().shop, before);
  assert.deepEqual(received, ['cam-retro']);
  stop();
  store.dispatch(recipeRequested('tim-neon'));
  assert.deepEqual(received, ['cam-retro']);
});

test('lỗi được giữ lại để giao diện hiện', () => {
  const { store } = createAppStore();
  store.dispatch(errorRaised('player.glb: HTTP 404'));
  assert.equal(store.getState().shop.error, 'player.glb: HTTP 404');
  assert.equal(initialShopState('bien-sau').scene.recipeId, 'bien-sau');
  assert.equal(isQualityLevel('ultra'), false);
});

test('hành động của vật trong tầm với được ghi vào kho và gỡ đi khi người chơi rời xa', () => {
  const { store } = createAppStore();
  assert.equal(store.getState().shop.nearbyAction, null);
  store.dispatch(nearbyActionChanged(SIT_AT_3));
  assert.deepEqual(store.getState().shop.nearbyAction, SIT_AT_3);
  assert.equal(nearbySeatOf(store.getState().shop), 'seat-3');
  store.dispatch(nearbyActionChanged(null));
  assert.equal(store.getState().shop.nearbyAction, null);
  assert.equal(nearbySeatOf(store.getState().shop), null);
});

test('rời khỏi ghế đang thuê thì hộp xác nhận tự đóng', () => {
  const { store } = createAppStore();
  store.dispatch(
    seatingChanged({ available: true, seated: null, taken: [], denied: null, error: null }),
  );
  store.dispatch(nearbyActionChanged(SIT_AT_1));
  store.dispatch(rentalConfirmationRequested({ seatId: 'seat-1', from: { x: 0, z: 0, yaw: 0 } }));
  assert.equal(store.getState().shop.rentalConfirmation?.seatId, 'seat-1');
  store.dispatch(nearbyActionChanged(null));
  assert.equal(store.getState().shop.rentalConfirmation, null);
});

test('lệnh dùng máy từ giao diện không đổi kho, lớp ứng dụng nhận qua listener', () => {
  const { store, listener } = createAppStore();
  let asked = 0;
  const stop = listener.startListening({
    actionCreator: useRequested,
    effect: () => {
      asked += 1;
    },
  });
  const before = store.getState().shop;
  store.dispatch(useRequested());
  assert.equal(store.getState().shop, before);
  assert.equal(asked, 1);
  stop();
});

test('chưa có phòng thì chuyện ngồi máy ở trạng thái tắt; phòng báo gì thì kho giữ đúng thế', () => {
  const { store } = createAppStore();
  assert.deepEqual(store.getState().shop.seating, {
    available: false,
    seated: null,
    taken: [],
    denied: null,
    error: null,
    pending: null,
  });
  const seated = {
    available: true,
    seated: 'seat-2',
    taken: ['seat-1'],
    denied: null,
    error: null,
  };
  store.dispatch(seatingChanged(seated));
  assert.deepEqual(store.getState().shop.seating, { ...seated, pending: null });
  assert.deepEqual(JSON.parse(JSON.stringify(store.getState().shop)), store.getState().shop);
});

test('hết phiên xoá dữ liệu thuê', () => {
  const initial = initialShopState();
  const active = {
    ...initial,
    session: { seatId: 'seat-2', endsAt: 31_000, offset: 2_000 },
  };
  const ended = shopSlice.reducer(active, {
    type: 'shop/sessionEnded',
    payload: 'expired',
  });
  assert.equal(ended.session, null);
});
