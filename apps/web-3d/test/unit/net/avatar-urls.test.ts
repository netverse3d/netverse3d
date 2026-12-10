import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AvatarUrls } from '../../../src/net/avatar-urls.ts';

function recorder(expiresInMs = 60 * 60_000) {
  const calls: { ids: string[]; size: number }[] = [];
  let now = 0;
  const urls = new AvatarUrls(
    async (ids, size) => {
      calls.push({ ids: [...ids], size });
      return Object.fromEntries(
        ids.filter((id) => id !== 'hidden').map((id) => [id, `${id}@${size}`]),
      );
    },
    () => now,
    expiresInMs,
  );
  return { urls, calls, advance: (ms: number) => (now += ms) };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test('nhiều ảnh xin cùng lúc gộp thành một lần gọi theo cỡ', async () => {
  const { urls, calls } = recorder();
  for (const id of ['a', 'b', 'a']) urls.request(id, 64);
  urls.request('c', 256);
  await settle();
  assert.deepEqual(calls, [
    { ids: ['a', 'b'], size: 64 },
    { ids: ['c'], size: 256 },
  ]);
  assert.equal(urls.get('a', 64), 'a@64');
  assert.equal(urls.get('c', 256), 'c@256');
});

test('ảnh đã có URL còn hạn thì không xin lại, sắp hết hạn thì xin mới', async () => {
  const { urls, calls, advance } = recorder(10 * 60_000);
  urls.request('a', 64);
  await settle();
  urls.request('a', 64);
  await settle();
  assert.equal(calls.length, 1);
  advance(9 * 60_000);
  urls.request('a', 64);
  await settle();
  assert.equal(calls.length, 2);
});

test('mã không xem được thì không có URL và không xin lại liên tục', async () => {
  const { urls, calls } = recorder();
  urls.request('hidden', 64);
  await settle();
  urls.request('hidden', 64);
  await settle();
  assert.equal(urls.get('hidden', 64), null);
  assert.equal(calls.length, 1);
});

test('báo cho người nghe khi có URL mới', async () => {
  const { urls } = recorder();
  let changes = 0;
  const stop = urls.subscribe(() => (changes += 1));
  urls.request('a', 64);
  await settle();
  stop();
  urls.request('b', 64);
  await settle();
  assert.equal(changes, 1);
});

test('lỗi mạng thì để lần sau xin lại', async () => {
  let fail = true;
  const urls = new AvatarUrls(async (ids) => {
    if (fail) throw new Error('offline');
    return Object.fromEntries(ids.map((id) => [id, id]));
  });
  urls.request('a', 64);
  await settle();
  assert.equal(urls.get('a', 64), null);
  fail = false;
  urls.request('a', 64);
  await settle();
  assert.equal(urls.get('a', 64), 'a');
});

test('chưa xin thì chưa biết (đang tải), lỗi mạng thì báo không có để giao diện hiện chữ viết tắt', async () => {
  const urls = new AvatarUrls(async () => {
    throw new Error('offline');
  });
  assert.equal(urls.get('a', 64), undefined);
  urls.request('a', 64);
  await settle();
  assert.equal(urls.get('a', 64), null);
});
