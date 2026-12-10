import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RoomPeer } from '../../../src/state/shop-slice.ts';
import { keepingOrder, shownPeople, type RosterEntry } from '../../../src/ui/people-roster.ts';

function entry(
  playerId: string,
  name: string,
  distance: number | null,
  username: string | null = null,
  account = true,
): RosterEntry {
  const peer: RoomPeer = { playerId, account, seatId: null, distance };
  return { peer, name, username };
}

const LAN = entry('lan', 'Lan Anh', 5, 'lan.anh');
const DUC = entry('duc', 'Đức', 2, 'duc99');
const GUEST = entry('guest-1', 'Khách', 0, null, false);
const FAR = entry('far', 'An', null, 'an');

test('người gần lên đầu, chưa biết khoảng cách xuống cuối, bằng nhau thì theo tên', () => {
  const tie = entry('binh', 'Bình', 2);
  assert.deepEqual(
    shownPeople([FAR, LAN, DUC, tie, GUEST], { query: '', group: 'all' }).map(
      (row) => row.peer.playerId,
    ),
    ['guest-1', 'binh', 'duc', 'lan', 'far'],
  );
});

test('tìm theo tên hoặc @username, không phân biệt hoa thường và dấu', () => {
  const people = [LAN, DUC, GUEST, FAR];
  const ids = (query: string) =>
    shownPeople(people, { query, group: 'all' }).map((row) => row.peer.playerId);
  assert.deepEqual(ids('@lan'), ['lan']);
  assert.deepEqual(ids('duc'), ['duc']);
  assert.deepEqual(ids('ĐỨC'), ['duc']);
  assert.deepEqual(ids('  anh '), ['lan']);
  assert.deepEqual(ids('khach'), ['guest-1']);
});

test('chọn nhóm có tài khoản hoặc khách', () => {
  const people = [LAN, GUEST];
  const ids = (group: 'accounts' | 'guests') =>
    shownPeople(people, { query: '', group }).map((row) => row.peer.playerId);
  assert.deepEqual(ids('accounts'), ['lan']);
  assert.deepEqual(ids('guests'), ['guest-1']);
});

test('đang có dòng mở thì giữ thứ tự cũ, người mới vào xếp cuối', () => {
  const sorted = shownPeople([FAR, LAN, DUC], { query: '', group: 'all' });
  assert.deepEqual(
    keepingOrder(sorted, ['far', 'lan']).map((row) => row.peer.playerId),
    ['far', 'lan', 'duc'],
  );
});
