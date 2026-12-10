import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  errorRaised,
  initialShopState,
  isQualityLevel,
  nearbyActionChanged,
  nearbySeatOf,
  peopleChanged,
  qualityRequested,
  rentalConfirmationRequested,
  recipeRequested,
  sceneChanged,
  seatingChanged,
  useRequested,
  distancesChanged,
  findRequested,
  findBearingChanged,
  personMenuOpened,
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

test('người trong tiệm vào kho gồm id, loại và máy đang ngồi; đi lại trong tầm cũ thì kho không đổi', () => {
  const { store } = createAppStore();
  const account = '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e';
  const walk = (x: number, seatId: string | null = null) => [
    { playerId: account, x, z: 0, yaw: 0, seatId, account: true },
    { playerId: 'guest-2', x: 1, z: 1, yaw: 0, seatId: 'seat-1', account: false },
  ];
  store.dispatch(peopleChanged(walk(0)));
  const roster = store.getState().shop.people;
  assert.deepEqual(roster, [
    { playerId: account, account: true, seatId: null, distance: null },
    { playerId: 'guest-2', account: false, seatId: 'seat-1', distance: null },
  ]);
  store.dispatch(peopleChanged(walk(5)));
  assert.equal(store.getState().shop.people, roster);
  store.dispatch(peopleChanged(walk(5, 'seat-4')));
  assert.equal(store.getState().shop.people[0]?.seatId, 'seat-4');
  store.dispatch(peopleChanged([]));
  assert.deepEqual(store.getState().shop.people, []);
});

test('khoảng cách tới từng người giữ qua lần báo người tiếp theo, chỉ đổi kho khi số mét đổi', () => {
  const { store } = createAppStore();
  const people = [
    { playerId: 'a', x: 0, z: 0, yaw: 0, seatId: null, account: true },
    { playerId: 'b', x: 0, z: 0, yaw: 0, seatId: null, account: false },
  ];
  store.dispatch(peopleChanged(people));
  store.dispatch(distancesChanged({ a: 3, b: 0 }));
  const roster = store.getState().shop.people;
  assert.deepEqual(
    roster.map(({ playerId, distance }) => [playerId, distance]),
    [
      ['a', 3],
      ['b', 0],
    ],
  );
  store.dispatch(distancesChanged({ a: 3, b: 0 }));
  assert.equal(store.getState().shop.people, roster);
  store.dispatch(peopleChanged([{ ...people[0]!, seatId: 'seat-2' }]));
  assert.deepEqual(store.getState().shop.people, [
    { playerId: 'a', account: true, seatId: 'seat-2', distance: 3 },
  ]);
});

test('tìm một người rồi bỏ tìm; người đó rời tiệm thì dấu tìm cũng bỏ', () => {
  const { store } = createAppStore();
  store.dispatch(peopleChanged([{ playerId: 'a', seatId: null, account: true }]));
  store.dispatch(findRequested('a'));
  assert.deepEqual(store.getState().shop.finding, { playerId: 'a', bearing: null });
  store.dispatch(findBearingChanged(90));
  assert.deepEqual(store.getState().shop.finding, { playerId: 'a', bearing: 90 });
  const before = store.getState().shop;
  store.dispatch(findBearingChanged(90));
  assert.equal(store.getState().shop, before, 'cùng hướng thì không đổi trạng thái');
  store.dispatch(findRequested(null));
  assert.equal(store.getState().shop.finding, null);
  store.dispatch(findRequested('a'));
  store.dispatch(peopleChanged([]));
  assert.equal(store.getState().shop.finding, null);
});

test('menu người ở gần mở theo người trong tầm, ra khỏi tầm thì đóng', () => {
  const { store } = createAppStore();
  const near = { id: 'person:a', target: 'a', label: 'interact' as const, key: 'KeyE' };
  store.dispatch(nearbyActionChanged(near));
  store.dispatch(personMenuOpened('a'));
  assert.equal(store.getState().shop.personMenu, 'a');
  store.dispatch(nearbyActionChanged(null));
  assert.equal(store.getState().shop.personMenu, null);
  store.dispatch(personMenuOpened('b'));
  assert.equal(store.getState().shop.personMenu, null);
});
