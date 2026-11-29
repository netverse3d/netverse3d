import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { identityApi } from './identity-api.ts';
import { createIdentitySession } from './identity-session.ts';
import { ApiError } from './api-request.ts';

test('báo riêng khi không lưu được yêu cầu logout và mạng gián đoạn', async () => {
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => null,
      setItem: () => {
        throw new Error('denied');
      },
    },
  });
  const login = mock.method(identityApi, 'browserLogin', async () => ({
    sessionId: 'session',
    revocationProof: 'proof',
    accessToken: 'access',
    expiresIn: 60,
  }));
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'session',
    revocationProof: 'proof',
    csrfToken: 'csrf',
  }));
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'player',
    email: null,
    displayName: null,
  }));
  const revoke = mock.method(identityApi, 'browserRevoke', async () => {
    throw new ApiError('CLIENT.UNAVAILABLE');
  });
  try {
    const session = createIdentitySession();
    await session.login('player@example.test', 'password');
    await assert.rejects(
      session.logout(),
      (error: unknown) => error instanceof ApiError && error.code === 'CLIENT.LOGOUT_NOT_SAVED',
    );
    assert.equal(session.snapshot().profile, null);
  } finally {
    login.mock.restore();
    csrf.mock.restore();
    profile.mock.restore();
    revoke.mock.restore();
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('đợi cookie mới khi server báo refresh đang xoay', async () => {
  let calls = 0;
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'session',
    csrfToken: 'csrf',
    revocationProof: 'proof',
    rotationPending: ++calls === 1,
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => {
    assert.equal(calls, 2);
    return { sessionId: 'session', accessToken: 'access', expiresIn: 60, revocationProof: 'proof' };
  });
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'player',
    email: null,
    displayName: null,
  }));
  try {
    const session = createIdentitySession();
    await session.refresh();
    assert.equal(session.snapshot().profile?.id, 'player');
    assert.equal(refresh.mock.callCount(), 1);
  } finally {
    csrf.mock.restore();
    refresh.mock.restore();
    profile.mock.restore();
  }
});

test('giữ bằng chứng khi refresh mất phản hồi sau logout', async () => {
  const data = new Map<string, string>();
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() {
        return data.size;
      },
      key: (index: number) => [...data.keys()][index] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    },
  });
  let release!: () => void;
  let signal!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const entered = new Promise<void>((resolve) => {
    signal = resolve;
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'session',
    csrfToken: 'csrf',
    revocationProof: 'refresh-proof',
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => {
    signal();
    await gate;
    throw new ApiError('CLIENT.UNAVAILABLE');
  });
  const revoke = mock.method(identityApi, 'browserRevoke', async () => {
    throw new ApiError('CLIENT.UNAVAILABLE');
  });
  const logout = mock.method(identityApi, 'browserLogout', async () => {
    throw new ApiError('CLIENT.UNAVAILABLE');
  });
  try {
    const session = createIdentitySession();
    const refreshing = session.refresh();
    await entered;
    const signingOut = session.logout();
    release();
    await Promise.allSettled([refreshing, signingOut]);
    assert.equal([...data.values()].includes('refresh-proof'), true);
    assert.equal(session.snapshot().profile, null);
  } finally {
    release();
    csrf.mock.restore();
    refresh.mock.restore();
    revoke.mock.restore();
    logout.mock.restore();
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('giữ bằng chứng khi refresh trả muộn sau logout và mất mạng', async () => {
  const data = new Map<string, string>();
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() {
        return data.size;
      },
      key: (index: number) => [...data.keys()][index] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    },
  });
  let release!: () => void;
  let signal!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const entered = new Promise<void>((resolve) => {
    signal = resolve;
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'session',
    csrfToken: 'csrf',
    revocationProof: 'refresh-proof',
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => {
    signal();
    await gate;
    return {
      sessionId: 'session',
      revocationProof: 'refresh-proof',
      accessToken: 'access',
      expiresIn: 60,
    };
  });
  const revoke = mock.method(identityApi, 'browserRevoke', async () => {
    throw new ApiError('CLIENT.UNAVAILABLE');
  });
  const logout = mock.method(identityApi, 'browserLogout', async () => {
    throw new ApiError('CLIENT.UNAVAILABLE');
  });
  try {
    const session = createIdentitySession();
    const refreshing = session.refresh();
    await entered;
    const signingOut = session.logout();
    release();
    await Promise.allSettled([refreshing, signingOut]);
    assert.equal([...data.values()].includes('refresh-proof'), true);
    assert.equal(session.snapshot().profile, null);
  } finally {
    release();
    csrf.mock.restore();
    refresh.mock.restore();
    revoke.mock.restore();
    logout.mock.restore();
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('giữ bằng chứng khi phản hồi đăng nhập đến sau logout và mất mạng', async () => {
  const data = new Map<string, string>();
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() {
        return data.size;
      },
      key: (index: number) => [...data.keys()][index] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    },
  });
  let release!: () => void;
  let signal!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const entered = new Promise<void>((resolve) => {
    signal = resolve;
  });
  const login = mock.method(identityApi, 'browserLogin', async () => {
    signal();
    await gate;
    return {
      sessionId: 'session',
      revocationProof: 'late-proof',
      accessToken: 'access',
      expiresIn: 60,
    };
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => {
    throw new ApiError('CLIENT.UNAVAILABLE');
  });
  const revoke = mock.method(identityApi, 'browserRevoke', async () => {
    throw new ApiError('CLIENT.UNAVAILABLE');
  });
  try {
    const session = createIdentitySession();
    const signIn = session.login('player@example.test', 'password');
    await entered;
    const signOut = session.logout();
    release();
    await Promise.allSettled([signIn, signOut]);
    assert.equal([...data.values()].includes('late-proof'), true);
    assert.equal(session.snapshot().profile, null);
  } finally {
    release();
    login.mock.restore();
    csrf.mock.restore();
    revoke.mock.restore();
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('giữ bằng chứng khi đăng xuất trong lúc hồ sơ đang tải', async () => {
  const data = new Map<string, string>();
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() {
        return data.size;
      },
      key: (index: number) => [...data.keys()][index] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    },
  });
  let release!: () => void;
  let signal!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const entered = new Promise<void>((resolve) => {
    signal = resolve;
  });
  const login = mock.method(identityApi, 'browserLogin', async () => ({
    sessionId: 'session',
    revocationProof: 'signed-proof',
    accessToken: 'access',
    expiresIn: 60,
  }));
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'session',
    revocationProof: 'signed-proof',
    csrfToken: 'csrf',
  }));
  const profile = mock.method(identityApi, 'profile', async () => {
    signal();
    await gate;
    return { id: 'player', email: null, displayName: null };
  });
  const revoke = mock.method(identityApi, 'browserRevoke', async () => {
    throw new ApiError('CLIENT.UNAVAILABLE');
  });
  try {
    const session = createIdentitySession();
    const signIn = session.login('player@example.test', 'password');
    await entered;
    const signOut = session.logout();
    release();
    await signIn;
    await assert.rejects(signOut);
    assert.equal([...data.values()].includes('signed-proof'), true);
    assert.equal(session.snapshot().profile, null);
  } finally {
    release();
    login.mock.restore();
    csrf.mock.restore();
    profile.mock.restore();
    revoke.mock.restore();
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('giữ yêu cầu thu hồi của hai phiên khi hai tab mất mạng', async () => {
  const data = new Map<string, string>();
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() {
        return data.size;
      },
      key: (index: number) => [...data.keys()][index] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    },
  });
  let online = false;
  let current = '';
  const login = mock.method(identityApi, 'browserLogin', async (email: string) => {
    current = email;
    return {
      sessionId: email,
      revocationProof: `proof-${email}`,
      accessToken: email,
      expiresIn: 60,
    };
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: current,
    revocationProof: `proof-${current}`,
    csrfToken: 'csrf',
  }));
  const profile = mock.method(identityApi, 'profile', async (token: string) => ({
    id: token,
    email: null,
    displayName: null,
  }));
  const revoke = mock.method(identityApi, 'browserRevoke', async () => {
    if (!online) throw new ApiError('CLIENT.UNAVAILABLE');
  });
  try {
    const first = createIdentitySession();
    const second = createIdentitySession();
    await first.login('first@example.test', 'password');
    await second.login('second@example.test', 'password');
    await assert.rejects(first.logout());
    await assert.rejects(second.logout());
    online = true;
    const next = createIdentitySession();
    await next.refresh();
    assert.deepEqual(
      revoke.mock.calls
        .slice(2)
        .map((call) => call.arguments[0])
        .sort(),
      ['proof-first@example.test', 'proof-second@example.test'],
    );
  } finally {
    login.mock.restore();
    csrf.mock.restore();
    profile.mock.restore();
    revoke.mock.restore();
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('khôi phục phiên mới sau khi thu hồi bằng chứng phiên cũ', async () => {
  const data = new Map([['netverse.identity.pendingLogout', 'proof:old-proof']]);
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      removeItem: (key: string) => data.delete(key),
    },
  });
  const revoke = mock.method(identityApi, 'browserRevoke', async () => {});
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'new',
    csrfToken: 'csrf',
    revocationProof: 'new-proof',
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => ({
    sessionId: 'new',
    accessToken: 'access',
    expiresIn: 60,
    revocationProof: 'new-proof',
  }));
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'new-player',
    email: null,
    displayName: null,
  }));
  try {
    const session = createIdentitySession();
    await session.refresh();
    assert.equal(session.snapshot().profile?.id, 'new-player');
    assert.equal(revoke.mock.calls[0]?.arguments[0], 'old-proof');
  } finally {
    revoke.mock.restore();
    csrf.mock.restore();
    refresh.mock.restore();
    profile.mock.restore();
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('gửi lại bằng chứng thu hồi sau khi mất phản hồi logout', async () => {
  const data = new Map<string, string>();
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() {
        return data.size;
      },
      key: (index: number) => [...data.keys()][index] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    },
  });
  const login = mock.method(identityApi, 'browserLogin', async () => ({
    sessionId: 'session',
    revocationProof: 'signed-proof',
    accessToken: 'access',
    expiresIn: 60,
  }));
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'session',
    revocationProof: 'signed-proof',
    csrfToken: 'csrf',
  }));
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'player',
    email: null,
    displayName: null,
  }));
  let online = false;
  const revoke = mock.method(identityApi, 'browserRevoke', async () => {
    if (!online) throw new ApiError('CLIENT.UNAVAILABLE');
  });
  try {
    const first = createIdentitySession();
    await first.login('player@example.test', 'password');
    await assert.rejects(first.logout());
    online = true;
    const next = createIdentitySession();
    await next.refresh();
    assert.equal(revoke.mock.callCount(), 2);
    assert.equal(revoke.mock.calls[1]?.arguments[0], 'signed-proof');
    assert.equal(next.snapshot().profile, null);
  } finally {
    login.mock.restore();
    csrf.mock.restore();
    profile.mock.restore();
    revoke.mock.restore();
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('không xoá yêu cầu thu hồi khi cookie thuộc phiên khác', async () => {
  const data = new Map([['netverse.identity.pendingLogout', 'old-session']]);
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      removeItem: (key: string) => data.delete(key),
    },
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'new-session',
    csrfToken: 'csrf',
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => ({
    sessionId: 'new-session',
    accessToken: 'access',
    expiresIn: 60,
  }));
  const login = mock.method(identityApi, 'browserLogin', async () => ({
    sessionId: 'new-session',
    accessToken: 'access',
    expiresIn: 60,
  }));
  try {
    const session = createIdentitySession();
    await session.refresh();
    assert.equal(session.snapshot().profile, null);
    assert.equal(session.snapshot().error, 'CLIENT.UNAVAILABLE');
    assert.equal(data.get('netverse.identity.pendingLogout'), 'old-session');
    assert.equal(refresh.mock.callCount(), 0);
    await assert.rejects(session.login('new@example.test', 'password'));
    assert.equal(login.mock.callCount(), 0);
  } finally {
    csrf.mock.restore();
    refresh.mock.restore();
    login.mock.restore();
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('đăng xuất vẫn thu hồi phiên khi storage bị từ chối', async () => {
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => null,
      setItem: () => {
        throw new Error('denied');
      },
    },
  });
  const login = mock.method(identityApi, 'browserLogin', async () => ({
    sessionId: 'session',
    accessToken: 'access',
    expiresIn: 60,
  }));
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'session',
    csrfToken: 'csrf',
  }));
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'player',
    email: null,
    displayName: null,
  }));
  const logout = mock.method(identityApi, 'browserLogout', async () => {});
  try {
    const session = createIdentitySession();
    await session.login('player@example.test', 'password');
    await session.logout();
    assert.equal(session.snapshot().profile, null);
    assert.equal(logout.mock.callCount(), 1);
  } finally {
    login.mock.restore();
    csrf.mock.restore();
    profile.mock.restore();
    logout.mock.restore();
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('thử thu hồi phiên trước khi khôi phục sau khi đăng xuất mất mạng', async () => {
  const data = new Map<string, string>();
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    },
  });
  let online = false;
  let revoked = false;
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'session',
    csrfToken: 'csrf',
  }));
  const login = mock.method(identityApi, 'browserLogin', async () => ({
    sessionId: 'session',
    accessToken: 'access',
    expiresIn: 60,
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => ({
    sessionId: 'session',
    accessToken: 'access',
    expiresIn: 60,
  }));
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'player',
    email: null,
    displayName: null,
  }));
  const logout = mock.method(identityApi, 'browserLogout', async () => {
    if (!online) throw new ApiError('CLIENT.UNAVAILABLE');
    revoked = true;
  });
  try {
    const first = createIdentitySession();
    await first.login('player@example.test', 'password');
    await assert.rejects(first.logout());
    online = true;
    const second = createIdentitySession();
    await second.refresh();
    assert.equal(revoked, true);
    assert.equal(second.snapshot().profile, null);
    assert.equal(refresh.mock.callCount(), 0);
  } finally {
    csrf.mock.restore();
    login.mock.restore();
    refresh.mock.restore();
    profile.mock.restore();
    logout.mock.restore();
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('không hiển thị đăng nhập khi token hết hạn trong lúc tải hồ sơ', async () => {
  let now = 1000;
  const clock = mock.method(Date, 'now', () => now);
  const login = mock.method(identityApi, 'browserLogin', async () => ({
    sessionId: 'session',
    accessToken: 'access',
    expiresIn: 60,
  }));
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'session',
    csrfToken: 'csrf',
  }));
  const profile = mock.method(identityApi, 'profile', async () => {
    now += 61000;
    return { id: 'player', email: null, displayName: null };
  });
  try {
    const session = createIdentitySession();
    await assert.rejects(session.login('player@example.test', 'password'));
    assert.equal(session.snapshot().profile, null);
  } finally {
    clock.mock.restore();
    login.mock.restore();
    csrf.mock.restore();
    profile.mock.restore();
  }
});

test('khôi phục lại sau khi tab khác đổi tài khoản trong lúc refresh', async () => {
  const channels = new Set<Channel>();
  class Channel {
    onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
    constructor() {
      channels.add(this);
    }
    close() {}
    postMessage() {}
  }
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldChannel = Object.getOwnPropertyDescriptor(globalThis, 'BroadcastChannel');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'BroadcastChannel', { configurable: true, value: Channel });
  let release!: () => void;
  let notify!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const entered = new Promise<void>((resolve) => {
    notify = resolve;
  });
  let calls = 0;
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'shared',
    csrfToken: 'csrf',
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => {
    calls += 1;
    if (calls === 1) {
      notify();
      await gate;
    }
    return { sessionId: 'shared', accessToken: 'access', expiresIn: 60 };
  });
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'player',
    email: null,
    displayName: null,
  }));
  try {
    const session = createIdentitySession();
    const unsubscribe = session.subscribe(() => {});
    session.restore();
    await entered;
    [...channels][0]?.onmessage?.({ data: 'changed' } as MessageEvent<unknown>);
    release();
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(session.snapshot().profile?.id, 'player');
    assert.equal(calls, 2);
    unsubscribe();
  } finally {
    release();
    csrf.mock.restore();
    refresh.mock.restore();
    profile.mock.restore();
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (oldChannel) Object.defineProperty(globalThis, 'BroadcastChannel', oldChannel);
    else Reflect.deleteProperty(globalThis, 'BroadcastChannel');
  }
});

test('khôi phục phiên bằng cookie và xoá refresh token cũ khỏi sessionStorage', async () => {
  const data = new Map([['netverse.identity.refresh', 'legacy-secret']]);
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: storage });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'session',
    csrfToken: 'csrf',
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => ({
    sessionId: 'session',
    accessToken: 'access',
    expiresIn: 60,
  }));
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'player',
    email: null,
    displayName: null,
  }));
  try {
    const session = createIdentitySession();
    session.restore();
    await session.refresh();
    assert.equal(session.snapshot().profile?.id, 'player');
    assert.equal(data.has('netverse.identity.refresh'), false);
    assert.equal(refresh.mock.callCount(), 1);
  } finally {
    csrf.mock.restore();
    refresh.mock.restore();
    profile.mock.restore();
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});

test('hai tab refresh đồng thời không mất phiên khi không có Web Locks', async () => {
  let release!: () => void;
  let signal!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const raced = new Promise<void>((resolve) => {
    signal = resolve;
  });
  let attempts = 0;
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'shared',
    csrfToken: 'csrf',
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => {
    attempts += 1;
    if (attempts === 1) await gate;
    else if (attempts === 2) {
      signal();
      throw new ApiError('IDENTITY.REFRESH_INVALID');
    }
    return { sessionId: 'shared', accessToken: 'access', expiresIn: 60 };
  });
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'player',
    email: null,
    displayName: null,
  }));
  try {
    const first = createIdentitySession();
    const second = createIdentitySession();
    const one = first.refresh();
    const two = second.refresh();
    await raced;
    release();
    await Promise.all([one, two]);
    assert.equal(first.snapshot().profile?.id, 'player');
    assert.equal(second.snapshot().profile?.id, 'player');
  } finally {
    release();
    csrf.mock.restore();
    refresh.mock.restore();
    profile.mock.restore();
  }
});

test('ngừng nghe sự kiện liên tab khi component huỷ đăng ký', async () => {
  let closed = false;
  class Channel {
    onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
    close() {
      closed = true;
    }
    postMessage() {}
  }
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldChannel = Object.getOwnPropertyDescriptor(globalThis, 'BroadcastChannel');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'BroadcastChannel', { configurable: true, value: Channel });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => {
    throw new ApiError('IDENTITY.REFRESH_INVALID');
  });
  try {
    const session = createIdentitySession();
    const unsubscribe = session.subscribe(() => {});
    session.restore();
    await session.refresh();
    unsubscribe();
    assert.equal(closed, true);
  } finally {
    csrf.mock.restore();
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (oldChannel) Object.defineProperty(globalThis, 'BroadcastChannel', oldChannel);
    else Reflect.deleteProperty(globalThis, 'BroadcastChannel');
  }
});

test('không giữ quyền tài khoản cũ khi cookie mới đã cấp nhưng bootstrap lỗi', async () => {
  let current = 'old';
  const login = mock.method(identityApi, 'browserLogin', async (email: string) => {
    current = email.startsWith('old') ? 'old' : 'new';
    return { sessionId: current, accessToken: `${current}-access`, expiresIn: 60 };
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => {
    if (current === 'new') throw new ApiError('CLIENT.UNAVAILABLE');
    return { sessionId: current, csrfToken: 'csrf' };
  });
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'old',
    email: null,
    displayName: null,
  }));
  try {
    const session = createIdentitySession();
    await session.login('old@example.test', 'password');
    await assert.rejects(session.login('new@example.test', 'password'));
    assert.equal(session.snapshot().profile, null);
    await assert.rejects(session.authorized('old', async (token) => token));
  } finally {
    login.mock.restore();
    csrf.mock.restore();
    profile.mock.restore();
  }
});

test('đăng xuất ở một tab xoá trạng thái đăng nhập ở tab khác', async () => {
  const channels = new Set<Channel>();
  class Channel {
    onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
    constructor() {
      channels.add(this);
    }
    postMessage(data: unknown) {
      for (const channel of channels) {
        if (channel !== this) channel.onmessage?.({ data } as MessageEvent<unknown>);
      }
    }
    close() {
      channels.delete(this);
    }
  }
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldChannel = Object.getOwnPropertyDescriptor(globalThis, 'BroadcastChannel');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'BroadcastChannel', { configurable: true, value: Channel });
  let cookie = false;
  const csrf = mock.method(identityApi, 'browserCsrf', async () => {
    if (!cookie) throw new ApiError('IDENTITY.REFRESH_INVALID');
    return { sessionId: 'shared', csrfToken: 'csrf' };
  });
  const login = mock.method(identityApi, 'browserLogin', async () => {
    cookie = true;
    return { sessionId: 'shared', accessToken: 'access', expiresIn: 60 };
  });
  const refresh = mock.method(identityApi, 'browserRefresh', async () => ({
    sessionId: 'shared',
    accessToken: 'access',
    expiresIn: 60,
  }));
  const logout = mock.method(identityApi, 'browserLogout', async () => {
    cookie = false;
  });
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'player',
    email: null,
    displayName: null,
  }));
  try {
    const first = createIdentitySession();
    const second = createIdentitySession();
    const unsubscribeFirst = first.subscribe(() => {});
    const unsubscribeSecond = second.subscribe(() => {});
    first.restore();
    second.restore();
    await Promise.all([first.refresh(), second.refresh()]);
    await first.login('player@example.test', 'password');
    await second.refresh();
    assert.equal(second.snapshot().profile?.id, 'player');
    await first.logout();
    assert.equal(second.snapshot().profile, null);
    await assert.rejects(second.authorized('player', async (token) => token));
    unsubscribeFirst();
    unsubscribeSecond();
  } finally {
    csrf.mock.restore();
    login.mock.restore();
    refresh.mock.restore();
    logout.mock.restore();
    profile.mock.restore();
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (oldChannel) Object.defineProperty(globalThis, 'BroadcastChannel', oldChannel);
    else Reflect.deleteProperty(globalThis, 'BroadcastChannel');
  }
});
