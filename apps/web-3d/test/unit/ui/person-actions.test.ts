import assert from 'node:assert/strict';
import { test } from 'node:test';
import { personActionsFor } from '../../../src/ui/person-actions.ts';

const shape = (account: boolean, place: 'list' | 'nearby') =>
  personActionsFor({ account, place }).map(({ id, enabled }) => [id, enabled]);

test('dòng của người có tài khoản: xem hồ sơ, tìm trong tiệm, nhắn tin và kết bạn còn khoá', () => {
  assert.deepEqual(shape(true, 'list'), [
    ['profile', true],
    ['find', true],
    ['chat', false],
    ['friend', false],
  ]);
});

test('đứng cạnh người có tài khoản thì không có mục tìm trong tiệm', () => {
  assert.deepEqual(shape(true, 'nearby'), [
    ['profile', true],
    ['chat', false],
    ['friend', false],
  ]);
});

test('khách chỉ có tìm trong tiệm ở danh sách, đứng cạnh thì không có menu', () => {
  assert.deepEqual(shape(false, 'list'), [['find', true]]);
  assert.deepEqual(shape(false, 'nearby'), []);
});
