import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { identityApi } from './identity-api.ts';
import { browserIdentity } from './browser-instance.ts';

test('báo rõ khi trình duyệt từ chối mở bộ nhớ đồng bộ', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  Object.defineProperty(globalThis, 'indexedDB', {
    configurable: true,
    value: {
      open() {
        throw new DOMException('Storage denied', 'SecurityError');
      },
    },
  });
  try {
    await assert.rejects(
      browserIdentity.get(),
      (error: unknown) =>
        error instanceof Error && error.message === 'CLIENT.BROWSER_STORAGE_REQUIRED',
    );
  } finally {
    if (previous) Object.defineProperty(globalThis, 'indexedDB', previous);
    else Reflect.deleteProperty(globalThis, 'indexedDB');
  }
});

test('báo rõ khi browser không hỗ trợ lưu định danh', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: undefined });
  try {
    await assert.rejects(
      browserIdentity.get(),
      (error: unknown) =>
        error instanceof Error && error.message === 'CLIENT.BROWSER_STORAGE_REQUIRED',
    );
  } finally {
    if (previous) Object.defineProperty(globalThis, 'indexedDB', previous);
    else Reflect.deleteProperty(globalThis, 'indexedDB');
  }
});

test('không gửi đăng nhập khi không tạo được định danh browser', async () => {
  const browser = mock.method(browserIdentity, 'get', async () => {
    throw new Error('unavailable');
  });
  const fetchMock = mock.method(globalThis, 'fetch', async () => {
    throw new Error('unexpected request');
  });
  try {
    await assert.rejects(identityApi.browserLogin('player@example.test', 'password'));
    assert.equal(fetchMock.mock.callCount(), 0);
  } finally {
    browser.mock.restore();
    fetchMock.mock.restore();
  }
});

test('gửi định danh browser khi đăng nhập', async () => {
  const id = 'A'.repeat(43);
  const browser = mock.method(browserIdentity, 'get', async () => id);
  const fetchMock = mock.method(
    globalThis,
    'fetch',
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      assert.equal((init?.headers as Record<string, string>)['X-Netverse-Browser'], id);
      return new Response(
        JSON.stringify({
          code: 'SUCCESS',
          result: {
            sessionId: 'session',
            accessToken: 'access',
            expiresIn: 60,
            revocationProof: 'proof',
          },
        }),
        { status: 200 },
      );
    },
  );
  try {
    await identityApi.browserLogin('player@example.test', 'password');
    assert.equal(fetchMock.mock.callCount(), 1);
  } finally {
    browser.mock.restore();
    fetchMock.mock.restore();
  }
});

test('từ chối bootstrap thiếu trạng thái xoay token', async () => {
  const fetchMock = mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response(
        JSON.stringify({
          code: 'SUCCESS',
          result: { sessionId: 'session', csrfToken: 'csrf', revocationProof: 'proof' },
        }),
        { status: 200 },
      ),
  );
  try {
    await assert.rejects(identityApi.browserCsrf());
  } finally {
    fetchMock.mock.restore();
  }
});

test('từ chối phản hồi đăng nhập thiếu bằng chứng thu hồi', async () => {
  const browser = mock.method(browserIdentity, 'get', async () => 'a'.repeat(43));
  const fetchMock = mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response(
        JSON.stringify({
          code: 'SUCCESS',
          result: { sessionId: 'session', accessToken: 'access', expiresIn: 60 },
        }),
        { status: 200 },
      ),
  );
  try {
    await assert.rejects(identityApi.browserLogin('player@example.test', 'password'));
    assert.equal(fetchMock.mock.callCount(), 1);
  } finally {
    browser.mock.restore();
    fetchMock.mock.restore();
  }
});

test('refresh browser gửi CSRF và không đưa refresh token vào body', async () => {
  const fetchMock = mock.method(
    globalThis,
    'fetch',
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      assert.equal((init?.headers as Record<string, string>)['X-Netverse-Request'], '1');
      assert.equal((init?.headers as Record<string, string>)['X-CSRF-Token'], 'csrf');
      assert.equal(init?.body, '{}');
      return new Response(
        JSON.stringify({
          code: 'SUCCESS',
          result: { accessToken: 'access', expiresIn: 60, revocationProof: 'proof' },
        }),
        { status: 200 },
      );
    },
  );
  try {
    await identityApi.browserRefresh('csrf');
    assert.equal(fetchMock.mock.callCount(), 1);
  } finally {
    fetchMock.mock.restore();
  }
});

test('tra hồ sơ công khai gọi đúng đường dẫn đã mã hoá, kèm token, và giữ mã lỗi khoá tài khoản', async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchMock = mock.method(
    globalThis,
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return calls.length === 1
        ? new Response(
            JSON.stringify({
              code: 'SUCCESS',
              result: {
                id: 'p',
                username: 'nguoi.choi',
                displayName: 'Người',
                avatar: { source: 'PRESET', mediaId: '6f1c2b8a-3d4e-5f60-8a1b-2c3d4e5f6a7b' },
                joinedOn: '2026-11-03',
              },
            }),
            { status: 200 },
          )
        : new Response(
            JSON.stringify({ code: 'IDENTITY.PLAYER_LOCKED', message: 'Player account is locked' }),
            { status: 403 },
          );
    },
  );
  try {
    const player = await identityApi.publicPlayer('access', 'nguoi chơi/1');
    assert.equal(player.username, 'nguoi.choi');
    assert.equal(calls[0]?.url, '/api/identity/v1/players/nguoi%20ch%C6%A1i%2F1');
    assert.equal(calls[0]?.init?.method ?? 'GET', 'GET');
    assert.equal(
      (calls[0]?.init?.headers as Record<string, string>).Authorization ??
        (calls[0]?.init?.headers as Record<string, string>).authorization,
      'Bearer access',
    );
    await assert.rejects(
      identityApi.publicPlayer('access', 'bi-khoa'),
      (error: unknown) => error instanceof Error && error.message === 'IDENTITY.PLAYER_LOCKED',
    );
  } finally {
    fetchMock.mock.restore();
  }
});
