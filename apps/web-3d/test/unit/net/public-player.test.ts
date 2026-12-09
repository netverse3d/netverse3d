import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../../../src/net/api-request.ts';
import { lookupPublicPlayer } from '../../../src/net/public-player.ts';

const PROFILE = {
  id: '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e',
  username: 'lan.anh',
  displayName: 'Lan Anh',
  avatar: { source: 'PRESET' as const, mediaId: '6f1c2b8a-3d4e-5f60-8a1b-2c3d4e5f6a7b' },
  joinedOn: '2026-11-03',
};

test('tra được hồ sơ thì trả nguyên hồ sơ', async () => {
  assert.deepEqual(await lookupPublicPlayer(async () => PROFILE), { profile: PROFILE });
});

test('tài khoản bị khoá, không tồn tại và lỗi khác được phân loại khác nhau', async () => {
  const failed = (reason: unknown) =>
    lookupPublicPlayer(async () => {
      throw reason;
    });
  assert.deepEqual(await failed(new ApiError('IDENTITY.PLAYER_LOCKED')), { error: 'locked' });
  assert.deepEqual(await failed(new ApiError('IDENTITY.PLAYER_NOT_FOUND')), { error: 'missing' });
  assert.deepEqual(await failed(new ApiError('CLIENT.UNAVAILABLE')), { error: 'failed' });
  assert.deepEqual(await failed(new ApiError('COMMON.UNAUTHENTICATED')), { error: 'failed' });
  assert.deepEqual(await failed(new TypeError('Failed to fetch')), { error: 'failed' });
});
