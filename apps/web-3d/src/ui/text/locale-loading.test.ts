import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocaleLoader } from './locale-loading.ts';
import {
  createLocaleFormatters,
  pluralMessage,
  validateLocaleMessages,
} from './locale-messages.ts';

test('chỉ nạp gói đã chọn và dùng lại lần nạp đồng thời', async () => {
  const calls: string[] = [];
  const load = createLocaleLoader({
    vi: {
      load: async () => {
        calls.push('vi');
        return { title: 'Tiệm net' };
      },
    },
    en: {
      load: async () => {
        calls.push('en');
        return { title: 'Gaming café' };
      },
    },
  });
  const english = await Promise.all([load('en'), load('en')]);
  assert.deepEqual(english, [{ title: 'Gaming café' }, { title: 'Gaming café' }]);
  assert.deepEqual(calls, ['en']);
  assert.equal((await load('vi')).title, 'Tiệm net');
  assert.deepEqual(calls, ['en', 'vi']);
});

test('nạp lại gói sau lỗi tải', async () => {
  let attempts = 0;
  const load = createLocaleLoader({
    vi: {
      load: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error('Network unavailable');
        return { title: 'Tiệm net' };
      },
    },
  });
  await assert.rejects(load('vi'), /Network unavailable/);
  assert.equal((await load('vi')).title, 'Tiệm net');
});

const reference = {
  view: {
    title: 'Thông báo',
    unread: { plural: 'count', forms: { other: '{count} chưa đọc' } },
    player: 'Người chơi {name}',
  },
};

test('kiểm gói đủ khoá, đúng tham số và đúng nhánh số nhiều', () => {
  const english = {
    view: {
      title: 'Notifications',
      unread: { plural: 'count', forms: { one: '{count} unread', other: '{count} unread' } },
      player: 'Player {name}',
    },
  };
  assert.deepEqual(validateLocaleMessages('en-US', reference, english), []);
  const broken = [
    [{ view: { ...english.view, title: undefined } }, /en-US.*view\.title/],
    [{ view: { ...english.view, player: 'Player {value}' } }, /en-US.*view\.player/],
    [
      { view: { ...english.view, unread: { plural: 'count', forms: { one: '{count} unread' } } } },
      /en-US.*view\.unread.*other/,
    ],
    [
      {
        view: {
          ...english.view,
          unread: { plural: 'count', forms: { two: '{count} unread', other: '{count} unread' } },
        },
      },
      /en-US.*view\.unread.*two/,
    ],
  ] as const;
  for (const [candidate, expected] of broken) {
    assert.match(validateLocaleMessages('en-US', reference, candidate).join('\n'), expected);
  }
});

test('từ chối khi một nhánh số nhiều bỏ tham số ngoài số đếm', () => {
  const source = { unread: pluralMessage('count', { other: '{count} của {name}' }) };
  const incomplete = {
    unread: pluralMessage('count', { one: 'One', other: '{count} from {name}' }),
  };
  const valid = {
    unread: pluralMessage('count', { one: 'One from {name}', other: '{count} from {name}' }),
  };
  assert.match(
    validateLocaleMessages('en-US', source, incomplete).join('\n'),
    /en-US.*unread.*one/,
  );
  assert.deepEqual(validateLocaleMessages('en-US', source, valid), []);
});

test('định dạng số và số nhiều theo locale, giữ chữ do người chơi nhập', () => {
  const vi = createLocaleFormatters('vi-VN');
  const en = createLocaleFormatters('en-US');
  assert.equal(
    vi.format('{balance} Xèng · {name}', {
      balance: 1234.5,
      name: 'An {Fox}',
    }),
    '1.234,5 Xèng · An {Fox}',
  );
  const unread = pluralMessage('count', {
    one: '{count} unread message',
    other: '{count} unread messages',
  });
  assert.equal(en.format(unread, { count: 1 }), '1 unread message');
  assert.equal(en.format(unread, { count: 1234 }), '1,234 unread messages');
});

test('cùng thời điểm được hiển thị theo quy ước ngày giờ của locale', () => {
  const date = new Date(2026, 11, 7, 14, 30);
  const vi = createLocaleFormatters('vi-VN');
  const en = createLocaleFormatters('en-US');
  const vietnamese = vi.dateTime.formatToParts(date);
  const english = en.dateTime.formatToParts(date);
  assert.equal(
    vietnamese.find(({ type }) => type === 'dayPeriod'),
    undefined,
  );
  assert.equal(english.find(({ type }) => type === 'dayPeriod')?.value, 'PM');
  assert.notEqual(vi.dateTime.format(date), en.dateTime.format(date));
});
