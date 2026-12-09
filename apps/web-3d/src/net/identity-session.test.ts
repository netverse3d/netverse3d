import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { ApiError } from './api-request.ts';
import { identityApi, type BrowserToken } from './identity-api.ts';
import { createIdentitySession } from './identity-session.ts';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function pair(id: string): BrowserToken {
  return { sessionId: id, accessToken: `${id}-access`, expiresIn: 60 };
}

test('thu hồi phiên đăng nhập đến muộn sau khi đã đăng xuất', async () => {
  const waiting = deferred<BrowserToken>();
  const started = deferred<void>();
  let cookie: string | null = null;
  const login = mock.method(identityApi, 'browserLogin', async () => {
    started.resolve();
    const result = await waiting.promise;
    cookie = result.sessionId;
    return result;
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => {
    if (!cookie) throw new ApiError('IDENTITY.REFRESH_INVALID');
    return { sessionId: cookie, csrfToken: cookie };
  });
  const logout = mock.method(identityApi, 'browserLogout', async () => {
    cookie = null;
  });
  try {
    const session = createIdentitySession();
    const attempt = session.login('player@example.test', 'password');
    await started.promise;
    const signingOut = session.logout();
    waiting.resolve(pair('old'));
    await attempt;
    await signingOut;
    assert.equal(session.snapshot().profile, null);
    assert.equal(cookie, null);
    assert.equal(logout.mock.callCount(), 1);
  } finally {
    login.mock.restore();
    csrf.mock.restore();
    logout.mock.restore();
  }
});

test('phiên đăng nhập cũ đến muộn không ghi đè tài khoản mới', async () => {
  const waiting = deferred<BrowserToken>();
  const started = deferred<void>();
  let cookie = '';
  const login = mock.method(identityApi, 'browserLogin', async (email: string) => {
    const result =
      email === 'old@example.test' ? (started.resolve(), await waiting.promise) : pair('new');
    cookie = result.sessionId;
    return result;
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: cookie,
    csrfToken: cookie,
  }));
  const logout = mock.method(identityApi, 'browserLogout', async () => {
    cookie = '';
  });
  const profile = mock.method(identityApi, 'profile', async (token: string) => ({
    id: token.split('-')[0] ?? '',
    email: null,
    displayName: null,
  }));
  try {
    const session = createIdentitySession();
    const old = session.login('old@example.test', 'password');
    await started.promise;
    const next = session.login('new@example.test', 'password');
    waiting.resolve(pair('old'));
    await old;
    await next;
    assert.equal(session.snapshot().profile?.id, 'new');
    assert.equal(cookie, 'new');
    assert.equal(logout.mock.callCount(), 1);
  } finally {
    login.mock.restore();
    csrf.mock.restore();
    logout.mock.restore();
    profile.mock.restore();
  }
});

test('đăng nhập thất bại không làm mất phiên đang khôi phục', async () => {
  const pending = deferred<BrowserToken>();
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: 'old',
    csrfToken: 'csrf',
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', () => pending.promise);
  const login = mock.method(identityApi, 'browserLogin', async () => {
    throw new ApiError('IDENTITY.INVALID_CREDENTIALS');
  });
  const profile = mock.method(identityApi, 'profile', async () => ({
    id: 'old',
    email: null,
    displayName: null,
  }));
  try {
    const session = createIdentitySession();
    session.restore();
    const attempt = session.login('new@example.test', 'password');
    pending.resolve(pair('old'));
    await assert.rejects(attempt);
    assert.equal(session.snapshot().profile?.id, 'old');
    assert.equal(session.snapshot().checking, false);
  } finally {
    csrf.mock.restore();
    refresh.mock.restore();
    login.mock.restore();
    profile.mock.restore();
  }
});

test('mất phản hồi khi đổi tài khoản không giữ quyền tài khoản trước', async () => {
  let cookie = 'old';
  const login = mock.method(identityApi, 'browserLogin', async (email: string) => {
    if (email === 'old@example.test') return pair('old');
    cookie = 'new';
    throw new ApiError('CLIENT.UNAVAILABLE');
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: cookie,
    csrfToken: cookie,
  }));
  const profile = mock.method(identityApi, 'profile', async (token: string) => ({
    id: token.split('-')[0] ?? '',
    email: null,
    displayName: null,
  }));
  const logout = mock.method(identityApi, 'browserLogout', async (csrfToken: string) => {
    assert.equal(csrfToken, 'new');
    cookie = '';
  });
  try {
    const session = createIdentitySession();
    await session.login('old@example.test', 'password');
    await assert.rejects(session.login('new@example.test', 'password'));
    assert.equal(session.snapshot().profile, null);
    await assert.rejects(session.authorized('old', async (token) => token));
    assert.equal(session.snapshot().error, 'CLIENT.UNAVAILABLE');
    await session.logout();
    assert.equal(cookie, '');
    assert.equal(logout.mock.callCount(), 1);
  } finally {
    login.mock.restore();
    csrf.mock.restore();
    profile.mock.restore();
    logout.mock.restore();
  }
});

test('refresh phiên cũ không ghi đè tài khoản đang đăng nhập', async () => {
  const pending = deferred<BrowserToken>();
  const started = deferred<void>();
  let cookie = '';
  const login = mock.method(identityApi, 'browserLogin', async (email: string) => {
    const result =
      email === 'old@example.test' ? pair('old') : (started.resolve(), await pending.promise);
    cookie = result.sessionId;
    return result;
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: cookie,
    csrfToken: cookie,
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => pair('old'));
  const profile = mock.method(identityApi, 'profile', async (token: string) => ({
    id: token.split('-')[0] ?? '',
    email: null,
    displayName: null,
  }));
  try {
    const session = createIdentitySession();
    await session.login('old@example.test', 'password');
    const next = session.login('new@example.test', 'password');
    await started.promise;
    await session.refresh();
    pending.resolve(pair('new'));
    await next;
    assert.equal(await session.authorized('new', async (token) => token), 'new-access');
    assert.equal(refresh.mock.callCount(), 0);
  } finally {
    login.mock.restore();
    csrf.mock.restore();
    refresh.mock.restore();
    profile.mock.restore();
  }
});

test('không dùng quyền của tài khoản cũ khi đang đăng nhập tài khoản khác', async () => {
  const pending = deferred<BrowserToken>();
  const started = deferred<void>();
  let cookie = '';
  const login = mock.method(identityApi, 'browserLogin', async (email: string) => {
    const result =
      email === 'old@example.test' ? pair('old') : (started.resolve(), await pending.promise);
    cookie = result.sessionId;
    return result;
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: cookie,
    csrfToken: cookie,
  }));
  const profile = mock.method(identityApi, 'profile', async (token: string) => ({
    id: token.split('-')[0] ?? '',
    email: null,
    displayName: null,
  }));
  try {
    const session = createIdentitySession();
    await session.login('old@example.test', 'password');
    const next = session.login('new@example.test', 'password');
    await started.promise;
    await assert.rejects(session.authorized('old', async (token) => token));
    pending.resolve(pair('new'));
    await next;
    assert.equal(await session.authorized('new', async (token) => token), 'new-access');
  } finally {
    login.mock.restore();
    csrf.mock.restore();
    profile.mock.restore();
  }
});

test('tab cũ bị từ chối liên kết thì đồng bộ sang tài khoản đang giữ cookie', async () => {
  let cookie = '';
  const login = mock.method(identityApi, 'browserLogin', async () => {
    cookie = 'old';
    return pair('old');
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: cookie,
    csrfToken: `${cookie}-csrf`,
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => pair(cookie));
  const profile = mock.method(identityApi, 'profile', async (token: string) => ({
    id: token.split('-')[0] ?? '',
    email: null,
    displayName: null,
  }));
  try {
    const session = createIdentitySession();
    await session.login('old@example.test', 'password');
    cookie = 'new';
    let sent: string[] = [];
    await assert.rejects(
      session.authorizedBrowser('old', async (token, csrfToken) => {
        sent = [token, csrfToken];
        throw new ApiError('IDENTITY.SESSION_REVOKED');
      }),
      (error: unknown) => error instanceof ApiError && error.code === 'IDENTITY.SESSION_REVOKED',
    );
    assert.deepEqual(sent, ['old-access', 'old-csrf']);
    assert.equal(session.snapshot().profile?.id, 'new');
  } finally {
    login.mock.restore();
    csrf.mock.restore();
    refresh.mock.restore();
    profile.mock.restore();
  }
});

function account(id: string, username: string, usernameChangeableAt: string | null = null) {
  return { id, email: null, displayName: id, username, usernameChangeableAt };
}

function refreshingSession(profileFor: (token: string) => Promise<ReturnType<typeof account>>) {
  let rotation = 0;
  let cookie = '';
  const login = mock.method(identityApi, 'browserLogin', async (email: string) => {
    cookie = email.split('@')[0] ?? '';
    return pair(cookie);
  });
  const csrf = mock.method(identityApi, 'browserCsrf', async () => ({
    sessionId: cookie,
    csrfToken: cookie,
  }));
  const refresh = mock.method(identityApi, 'browserRefresh', async () => ({
    ...pair(cookie),
    accessToken: `${cookie}-refresh-${++rotation}`,
  }));
  const profile = mock.method(identityApi, 'profile', profileFor);
  return () => {
    login.mock.restore();
    csrf.mock.restore();
    refresh.mock.restore();
    profile.mock.restore();
  };
}

test('hồ sơ vừa đổi trong lúc gia hạn phiên không bị hồ sơ cũ ghi đè', async () => {
  const stale = deferred<void>();
  const fetching = deferred<void>();
  const restore = refreshingSession(async (token) => {
    if (token === 'player-access') return account('player', 'cu');
    const snapshot = account('player', 'cu');
    fetching.resolve();
    await stale.promise;
    return snapshot;
  });
  try {
    const session = createIdentitySession();
    await session.login('player@example.test', 'password');
    const refreshing = session.refresh();
    await fetching.promise;
    session.profileChanged(account('player', 'moi', '2099-01-01T00:00:00.000Z'));
    stale.resolve();
    await refreshing;
    assert.equal(session.snapshot().profile?.username, 'moi');
    assert.equal(session.snapshot().profile?.usernameChangeableAt, '2099-01-01T00:00:00.000Z');
    assert.equal(await session.authorized('player', async (token) => token), 'player-refresh-1');
  } finally {
    restore();
  }
});

test('gia hạn phiên không có thay đổi xen giữa thì lấy hồ sơ mới nhất từ máy chủ', async () => {
  const restore = refreshingSession(async (token) =>
    account('player', token === 'player-access' ? 'cu' : 'tu-may-chu'),
  );
  try {
    const session = createIdentitySession();
    await session.login('player@example.test', 'password');
    await session.refresh();
    assert.equal(session.snapshot().profile?.username, 'tu-may-chu');
  } finally {
    restore();
  }
});

test('hồ sơ của tài khoản cũ đổi trong lúc đăng nhập tài khoản mới không được giữ lại', async () => {
  const fetching = deferred<void>();
  const release = deferred<void>();
  const restore = refreshingSession(async (token) => {
    const id = token.split('-')[0] ?? '';
    if (id === 'old') return account('old', 'cu');
    fetching.resolve();
    await release.promise;
    return account('new', 'moi');
  });
  try {
    const session = createIdentitySession();
    await session.login('old@example.test', 'password');
    const signingIn = session.login('new@example.test', 'password');
    await fetching.promise;
    session.profileChanged(account('old', 'doi-ten'));
    release.resolve();
    await signingIn;
    assert.equal(session.snapshot().profile?.id, 'new');
    assert.equal(session.snapshot().profile?.username, 'moi');
  } finally {
    restore();
  }
});
