import { ApiError } from './api-request.ts';
import {
  identityApi,
  type AccountProfile,
  type BrowserToken,
  type OAuthResult,
} from './identity-api.ts';

const LEGACY_KEY = 'netverse.identity.refresh';
const PENDING_LOGOUT_KEY = 'netverse.identity.pendingLogout';
const PENDING_LOGOUT_PREFIX = `${PENDING_LOGOUT_KEY}:`;
const RETRY_MS = 15000;
const RACE_RETRY_MS = 8000;
const RACE_RETRY_INTERVAL_MS = 1000;
const LOCK_NAME = 'netverse.identity.session';
const ended = new Set([
  'COMMON.UNAUTHENTICATED',
  'IDENTITY.ACCOUNT_SUSPENDED',
  'IDENTITY.REFRESH_INVALID',
  'IDENTITY.REFRESH_REUSED',
  'IDENTITY.SESSION_REVOKED',
]);

type SessionView = {
  checking: boolean;
  profile: AccountProfile | null;
  retryAt: number | null;
  error: string | null;
};

const INITIAL: SessionView = { checking: true, profile: null, retryAt: null, error: null };
const SIGNED_OUT: SessionView = { ...INITIAL, checking: false };

export function createIdentitySession() {
  let view = INITIAL;
  const listeners = new Set<() => void>();
  let accessToken: string | null = null;
  let expiresAt = 0;
  let csrfToken: string | null = null;
  let revocationProof: string | null = null;
  let sessionId: string | null = null;
  let revision = 0;
  let logoutGeneration = 0;
  let loginSequence = 0;
  let activeLogin: number | null = null;
  let refreshDeferred = false;
  let profileEdits = 0;
  let started = false;
  let pendingRefresh: Promise<void> | null = null;
  let refreshCandidate: { sessionId: string; csrfToken: string; revocationProof?: string } | null =
    null;
  let queue: Promise<void> = Promise.resolve();
  let channel: BroadcastChannel | null = null;

  function connectChannel() {
    if (
      !started ||
      channel ||
      listeners.size === 0 ||
      typeof window === 'undefined' ||
      typeof BroadcastChannel === 'undefined'
    )
      return;
    channel = new BroadcastChannel(LOCK_NAME);
    channel.onmessage = (event: MessageEvent<unknown>) => {
      if (event.data === 'logout') {
        logoutGeneration += 1;
        forget();
      }
      if (event.data === 'changed') {
        forget();
        if (pendingRefresh) void pendingRefresh.then(() => refresh());
        else void refresh();
      }
    };
  }

  function publish(next: SessionView) {
    view = next;
    for (const listen of listeners) listen();
  }

  function forget(error: string | null = null) {
    revision += 1;
    accessToken = null;
    csrfToken = null;
    revocationProof = null;
    sessionId = null;
    expiresAt = 0;
    publish({ ...SIGNED_OUT, error });
  }

  function exclusive<T>(operation: () => Promise<T>): Promise<T> {
    const run = () =>
      typeof navigator !== 'undefined' && navigator.locks
        ? navigator.locks.request(LOCK_NAME, operation)
        : operation();
    const next = queue.then(run, run);
    queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async function accept(
    pair: BrowserToken,
    csrf: string,
    turn: number,
    requestedAt: number,
    proof?: string,
  ) {
    if (revision !== turn) return;
    const edits = profileEdits;
    const fetched = await identityApi.profile(pair.accessToken);
    if (revision !== turn) return;
    const profile =
      edits !== profileEdits && view.profile?.id === fetched.id ? view.profile : fetched;
    const lifetime = pair.expiresIn * 1000;
    expiresAt = requestedAt + lifetime;
    if (expiresAt <= Date.now()) throw new ApiError('COMMON.UNAUTHENTICATED');
    accessToken = pair.accessToken;
    csrfToken = csrf;
    revocationProof = proof ?? pair.revocationProof ?? null;
    sessionId = pair.sessionId;
    publish({
      checking: false,
      profile,
      retryAt: expiresAt - Math.min(60000, lifetime / 5),
      error: null,
    });
  }

  async function bootstrap() {
    return identityApi.browserCsrf();
  }

  async function revokeLateSession(id: string, proof: string): Promise<void> {
    const key = `${PENDING_LOGOUT_PREFIX}${id}`;
    let saved = false;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, proof);
        saved = true;
      }
    } catch {
      saved = false;
    }
    await identityApi.browserRevoke(proof);
    if (saved && localStorage.getItem(key) === proof) localStorage.removeItem(key);
  }

  async function finishPendingLogout(): Promise<boolean> {
    if (typeof localStorage === 'undefined') return false;
    const proofKeys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(PENDING_LOGOUT_PREFIX)) proofKeys.push(key);
    }
    for (const key of proofKeys) {
      const proof = localStorage.getItem(key);
      if (!proof) continue;
      await identityApi.browserRevoke(proof);
      if (localStorage.getItem(key) === proof) localStorage.removeItem(key);
    }
    const pending = localStorage.getItem(PENDING_LOGOUT_KEY);
    if (!pending) return false;
    if (pending.startsWith('proof:')) {
      await identityApi.browserRevoke(pending.slice(6));
      if (localStorage.getItem(PENDING_LOGOUT_KEY) === pending)
        localStorage.removeItem(PENDING_LOGOUT_KEY);
      return false;
    }
    try {
      const info = await bootstrap();
      if (info.sessionId !== pending) throw new ApiError('CLIENT.UNAVAILABLE');
      await identityApi.browserLogout(info.csrfToken);
    } catch (error) {
      if (error instanceof ApiError && ended.has(error.code))
        throw new ApiError('CLIENT.UNAVAILABLE');
      throw error;
    }
    if (localStorage.getItem(PENDING_LOGOUT_KEY) === pending)
      localStorage.removeItem(PENDING_LOGOUT_KEY);
    return true;
  }

  async function rotate(turn: number, logoutTurn: number) {
    let info = await bootstrap();
    if (logoutGeneration !== logoutTurn && info.revocationProof) {
      await revokeLateSession(info.sessionId, info.revocationProof);
      throw new ApiError('COMMON.UNAUTHENTICATED');
    }
    refreshCandidate = info;
    const deadline = Date.now() + RACE_RETRY_MS;
    while (true) {
      if (info.rotationPending) {
        if (Date.now() >= deadline || revision !== turn) throw new ApiError('CLIENT.UNAVAILABLE');
        await new Promise((resolve) => setTimeout(resolve, RACE_RETRY_INTERVAL_MS));
        info = await bootstrap();
        refreshCandidate = info;
        continue;
      }
      try {
        const requestedAt = Date.now();
        const pair = await identityApi.browserRefresh(info.csrfToken);
        if (pair.sessionId !== info.sessionId) throw new ApiError('COMMON.UNAUTHENTICATED');
        return { pair, info, requestedAt };
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== 'IDENTITY.REFRESH_INVALID') throw error;
        while (Date.now() < deadline && revision === turn) {
          await new Promise((resolve) => setTimeout(resolve, RACE_RETRY_INTERVAL_MS));
          try {
            info = await bootstrap();
            refreshCandidate = info;
            break;
          } catch (reason) {
            if (!(reason instanceof ApiError) || reason.code !== 'IDENTITY.REFRESH_INVALID')
              throw reason;
          }
        }
        if (Date.now() >= deadline || revision !== turn) throw new ApiError('CLIENT.UNAVAILABLE');
      }
    }
  }

  function refresh() {
    if (activeLogin !== null) {
      refreshDeferred = true;
      return Promise.resolve();
    }
    if (pendingRefresh) return pendingRefresh;
    const turn = revision;
    const logoutTurn = logoutGeneration;
    pendingRefresh = exclusive(async () => {
      if (await finishPendingLogout()) {
        if (revision === turn) forget();
        return;
      }
      const { pair, info, requestedAt } = await rotate(turn, logoutTurn);
      if (logoutGeneration !== logoutTurn && info.revocationProof) {
        await revokeLateSession(info.sessionId, info.revocationProof);
        return;
      }
      await accept(pair, info.csrfToken, turn, requestedAt, info.revocationProof);
    })
      .catch((error: unknown) => {
        if (revision !== turn) return;
        const code = error instanceof ApiError ? error.code : 'CLIENT.UNAVAILABLE';
        if (ended.has(code)) {
          forget(view.checking ? null : code);
          return;
        }
        const now = Date.now();
        const profile = expiresAt > now ? view.profile : null;
        publish({
          checking: false,
          profile,
          retryAt: profile ? Math.min(now + RETRY_MS, expiresAt) : now + RETRY_MS,
          error: profile ? null : code,
        });
      })
      .finally(() => {
        refreshCandidate = null;
        pendingRefresh = null;
      });
    return pendingRefresh;
  }

  async function completeSignIn<Outcome>(
    request: () => Promise<{ pair?: BrowserToken; outcome: Outcome }>,
    preservedErrors: string[],
  ): Promise<Outcome | undefined> {
    const attempt = ++loginSequence;
    activeLogin = attempt;
    let succeeded = false;
    try {
      if (pendingRefresh) await pendingRefresh;
      if (attempt !== loginSequence) throw new ApiError('COMMON.UNAUTHENTICATED');
      const turn = ++revision;
      return await exclusive(async () => {
        if (attempt !== loginSequence) throw new ApiError('COMMON.UNAUTHENTICATED');
        await finishPendingLogout();
        const requestedAt = Date.now();
        let result: { pair?: BrowserToken; outcome: Outcome };
        try {
          result = await request();
        } catch (error) {
          const unchanged = error instanceof ApiError && preservedErrors.includes(error.code);
          if (!unchanged && revision === turn) {
            forget('CLIENT.UNAVAILABLE');
            publish({ ...view, retryAt: Date.now() + RETRY_MS });
            channel?.postMessage('changed');
          }
          throw error;
        }
        const { pair, outcome } = result;
        if (!pair) return revision === turn ? outcome : undefined;
        if (revision !== turn && pair.revocationProof) {
          await revokeLateSession(pair.sessionId, pair.revocationProof);
          return;
        }
        if (revision === turn) {
          accessToken = null;
          csrfToken = null;
          sessionId = pair.sessionId;
          revocationProof = pair.revocationProof ?? null;
          expiresAt = 0;
          publish({ checking: true, profile: null, retryAt: null, error: null });
        }
        try {
          const info = await bootstrap();
          if (info.sessionId !== pair.sessionId) throw new ApiError('COMMON.UNAUTHENTICATED');
          if (revision !== turn) {
            await identityApi.browserLogout(info.csrfToken).catch(() => undefined);
            return;
          }
          await accept(pair, info.csrfToken, turn, requestedAt, info.revocationProof);
          succeeded = revision === turn;
          if (succeeded) channel?.postMessage('changed');
          return succeeded ? outcome : undefined;
        } catch (error) {
          if (revision === turn) {
            publish({
              checking: false,
              profile: null,
              retryAt: Date.now() + RETRY_MS,
              error: 'CLIENT.UNAVAILABLE',
            });
          }
          throw error;
        }
      });
    } finally {
      if (activeLogin === attempt) {
        activeLogin = null;
        const retry = refreshDeferred && !succeeded;
        refreshDeferred = false;
        if (retry) void refresh();
      }
    }
  }

  return {
    snapshot: () => view,
    serverSnapshot: () => INITIAL,
    subscribe(listener: () => void) {
      listeners.add(listener);
      connectChannel();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          channel?.close();
          channel = null;
        }
      };
    },
    restore() {
      if (started) return;
      started = true;
      try {
        sessionStorage.removeItem(LEGACY_KEY);
      } catch {
        publish({ ...view, error: 'CLIENT.UNAVAILABLE' });
      }
      connectChannel();
      void refresh();
    },
    refresh,
    profileChanged(profile: AccountProfile) {
      if (view.profile?.id !== profile.id) return;
      profileEdits += 1;
      publish({ ...view, profile });
    },
    async authorized<T>(subject: string, operation: (token: string) => Promise<T>): Promise<T> {
      const turn = revision;
      if (activeLogin !== null || view.profile?.id !== subject)
        throw new ApiError('COMMON.UNAUTHENTICATED');
      if (Date.now() >= expiresAt) await refresh();
      if (!accessToken || Date.now() >= expiresAt || revision !== turn)
        throw new ApiError('COMMON.UNAUTHENTICATED');
      const result = await operation(accessToken);
      if (revision !== turn) throw new ApiError('COMMON.UNAUTHENTICATED');
      return result;
    },
    async authorizedBrowser<T>(
      subject: string,
      operation: (token: string, csrf: string) => Promise<T>,
    ): Promise<T> {
      try {
        return await this.authorized(subject, (token) => {
          if (!csrfToken) throw new ApiError('COMMON.UNAUTHENTICATED');
          return operation(token, csrfToken);
        });
      } catch (error) {
        if (error instanceof ApiError && error.code === 'IDENTITY.SESSION_REVOKED') await refresh();
        throw error;
      }
    },
    async login(email: string, password: string) {
      await completeSignIn(
        async () => ({
          pair: await identityApi.browserLogin(email, password),
          outcome: undefined,
        }),
        ['IDENTITY.INVALID_CREDENTIALS', 'CLIENT.BROWSER_STORAGE_REQUIRED'],
      );
    },
    async oauthSignIn(request: () => Promise<OAuthResult>) {
      return completeSignIn(async () => {
        const outcome = await request();
        return { outcome, pair: outcome.status === 'signed-in' ? outcome.session : undefined };
      }, [
        'IDENTITY.INVALID_CREDENTIALS',
        'IDENTITY.INVALID_OTP',
        'IDENTITY.SOCIAL_CREDENTIAL_INVALID',
        'IDENTITY.EMAIL_LINK_REQUIRED',
        'IDENTITY.IDENTITY_ALREADY_LINKED',
        'CLIENT.BROWSER_STORAGE_REQUIRED',
      ]);
    },
    async logout() {
      loginSequence += 1;
      logoutGeneration += 1;
      const previousSession = sessionId ?? refreshCandidate?.sessionId ?? null;
      const previousCsrf = csrfToken ?? refreshCandidate?.csrfToken ?? null;
      const previousProof = revocationProof ?? refreshCandidate?.revocationProof ?? null;
      forget();
      channel?.postMessage('logout');
      let persisted = false;
      const pendingKey =
        previousProof && previousSession
          ? `${PENDING_LOGOUT_PREFIX}${previousSession}`
          : PENDING_LOGOUT_KEY;
      try {
        if (previousSession && typeof localStorage !== 'undefined') {
          localStorage.setItem(pendingKey, previousProof ?? previousSession);
          persisted = true;
        }
      } catch {
        persisted = false;
      }
      await exclusive(async () => {
        try {
          if (previousProof) {
            await identityApi.browserRevoke(previousProof);
            if (persisted && localStorage.getItem(pendingKey) === previousProof)
              localStorage.removeItem(pendingKey);
            return;
          }
          const info =
            previousCsrf && previousSession
              ? { sessionId: previousSession, csrfToken: previousCsrf }
              : await bootstrap();
          await identityApi.browserLogout(info.csrfToken);
          if (persisted && localStorage.getItem(PENDING_LOGOUT_KEY) === info.sessionId)
            localStorage.removeItem(PENDING_LOGOUT_KEY);
        } catch (error) {
          if (!(error instanceof ApiError) || !ended.has(error.code)) {
            if (!persisted) throw new ApiError('CLIENT.LOGOUT_NOT_SAVED');
            throw error;
          }
        }
      });
    },
  };
}
