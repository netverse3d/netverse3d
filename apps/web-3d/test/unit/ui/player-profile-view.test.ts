import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../../../src/net/api-request.ts';
import { initialsOf, profileViewOf } from '../../../src/ui/player-profile-view.ts';

const PROFILE = {
  id: '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e',
  username: 'lan.anh',
  displayName: 'Lan Anh',
  avatarUrl: null,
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
  const failed = (code: string) =>
    profileViewOf({ account: true, signedIn: true, lookup: { error: new ApiError(code) } }).kind;
  assert.equal(failed('IDENTITY.PLAYER_LOCKED'), 'locked');
  assert.equal(failed('IDENTITY.PLAYER_NOT_FOUND'), 'missing');
  assert.equal(failed('CLIENT.UNAVAILABLE'), 'error');
  assert.equal(failed('COMMON.UNAUTHENTICATED'), 'error');
});

test('chữ cái đầu lấy từ tên hiển thị, thiếu thì từ username', () => {
  assert.equal(initialsOf(PROFILE), 'LA');
  assert.equal(initialsOf({ ...PROFILE, displayName: 'Đỗ' }), 'Đ');
  assert.equal(initialsOf({ ...PROFILE, displayName: null }), 'L');
  assert.equal(initialsOf({ ...PROFILE, displayName: '  ', username: null }), '');
});
