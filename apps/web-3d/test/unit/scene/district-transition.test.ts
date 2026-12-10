import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createDistrictTransition,
  type PreparedDistrict,
} from '../../../src/scene/district-transition.ts';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

test('tải lỗi vẫn ở cửa hàng và thử lại được', async () => {
  const pending = deferred<PreparedDistrict>();
  const calls: string[] = [];
  let attempts = 0;
  const transition = createDistrictTransition({
    load: () => {
      attempts += 1;
      return attempts === 1
        ? pending.promise
        : Promise.resolve({
            enter: () => calls.push('enter'),
            discard: () => calls.push('discard'),
          });
    },
    onChange: ({ phase }) => calls.push(phase),
  });

  const first = transition.start();
  assert.equal(transition.state().phase, 'loading');
  await transition.start();
  assert.equal(attempts, 1);
  pending.reject(new Error('Không tải được bản đồ'));
  await first;
  assert.deepEqual(transition.state(), { phase: 'error', error: 'Không tải được bản đồ' });
  await transition.start();
  assert.equal(transition.state().phase, 'district');
  assert.deepEqual(calls, ['loading', 'error', 'loading', 'enter', 'district']);
});

test('hủy lượt tải thì kết quả đến muộn không được gắn vào cảnh', async () => {
  const pending = deferred<PreparedDistrict>();
  const calls: string[] = [];
  let signal: AbortSignal | undefined;
  const transition = createDistrictTransition({
    load: (nextSignal) => {
      signal = nextSignal;
      return pending.promise;
    },
    onChange: ({ phase }) => calls.push(phase),
  });

  const first = transition.start();
  transition.cancel();
  assert.equal(signal?.aborted, true);
  assert.equal(transition.state().phase, 'shop');
  pending.resolve({ enter: () => calls.push('enter'), discard: () => calls.push('discard') });
  await first;
  assert.deepEqual(calls, ['loading', 'shop', 'discard']);
});

test('lượt tải cũ không ghi đè lượt thử mới', async () => {
  const old = deferred<PreparedDistrict>();
  const current = deferred<PreparedDistrict>();
  const calls: string[] = [];
  let attempts = 0;
  const transition = createDistrictTransition({
    load: () => (++attempts === 1 ? old.promise : current.promise),
    onChange: ({ phase }) => calls.push(phase),
  });

  const first = transition.start();
  transition.cancel();
  const second = transition.start();
  old.resolve({ enter: () => calls.push('old enter'), discard: () => calls.push('old discard') });
  await first;
  assert.equal(transition.state().phase, 'loading');
  current.resolve({
    enter: () => calls.push('new enter'),
    discard: () => calls.push('new discard'),
  });
  await second;
  assert.deepEqual(calls, ['loading', 'shop', 'loading', 'old discard', 'new enter', 'district']);
});
