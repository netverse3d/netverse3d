import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  initialsOf,
  joinedDateOf,
  daysSinceJoined,
  profileViewOf,
} from '../../../src/ui/player-profile-view.ts';

const PROFILE = {
  id: '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e',
  username: 'lan.anh',
  displayName: 'Lan Anh',
  avatar: { source: 'PRESET' as const, mediaId: '6f1c2b8a-3d4e-5f60-8a1b-2c3d4e5f6a7b' },
  joinedOn: '2026-11-03',
};

test('khách trong phòng không có hồ sơ, kể cả khi mình đã đăng nhập', () => {
  assert.deepEqual(profileViewOf({ account: false, signedIn: true }), { kind: 'guest' });
});

test('chưa đăng nhập thì không tra hồ sơ, chỉ mời đăng nhập', () => {
  assert.deepEqual(profileViewOf({ account: true, signedIn: false }), { kind: 'signed-out' });
});

test('đang tra thì báo đang tải; có kết quả thì hiện hồ sơ', () => {
  assert.deepEqual(profileViewOf({ account: true, signedIn: true }), { kind: 'loading' });
  assert.deepEqual(profileViewOf({ account: true, signedIn: true, lookup: { profile: PROFILE } }), {
    kind: 'ready',
    profile: PROFILE,
  });
});

test('tài khoản bị khoá, không tồn tại và lỗi khác được báo khác nhau', () => {
  const failed = (error: 'locked' | 'missing' | 'failed') =>
    profileViewOf({ account: true, signedIn: true, lookup: { error } }).kind;
  assert.equal(failed('locked'), 'locked');
  assert.equal(failed('missing'), 'missing');
  assert.equal(failed('failed'), 'error');
});

test('chữ cái đầu lấy từ tên hiển thị, thiếu thì từ username', () => {
  assert.equal(initialsOf(PROFILE), 'LA');
  assert.equal(initialsOf({ ...PROFILE, displayName: 'Đỗ' }), 'Đ');
  assert.equal(initialsOf({ ...PROFILE, displayName: null }), 'L');
  assert.equal(initialsOf({ ...PROFILE, displayName: '  ', username: null }), '');
});

test('ngày tham gia đọc theo ngày UTC, chuỗi hỏng thì bỏ qua', () => {
  assert.equal(joinedDateOf(PROFILE)?.toISOString(), '2026-11-03T00:00:00.000Z');
  assert.equal(joinedDateOf({ ...PROFILE, joinedOn: 'không phải ngày' }), null);
  assert.equal(joinedDateOf({ ...PROFILE, joinedOn: '2026-02-30' }), null);
});

test('số ngày ở Netverse đếm theo ngày lịch của người xem, ngày đầu tiên là ngày 1', () => {
  const joined = new Date('2026-11-03T00:00:00.000Z');
  assert.equal(daysSinceJoined(joined, new Date(2026, 10, 3, 23, 59)), 1);
  assert.equal(daysSinceJoined(joined, new Date(2026, 11, 9, 8, 0)), 37);
  assert.equal(daysSinceJoined(joined, new Date(2026, 10, 1)), 1);
});
