import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { FAKE_PEOPLE } from '../dev/fake-people.ts';
import { FIXTURE_PRESETS, FIXTURE_PROVIDER_AVATAR, fixtureMediaExists } from './media-fixture.ts';

export const identityCalls: string[] = [];
const email = 'player@example.test';
export const DISPLAY_NAME = 'Người chơi thử';
let displayName: string | null = null;
const initialPassword = 'test-password-1';
let password = initialPassword;
let verified = false;
let generation = 0;
let refreshToken = '';
let username: string | null = null;
let usernameChangeableAt: string | null = null;
const USERNAME_HOLD_MS = 30 * 24 * 60 * 60 * 1000;
export const TAKEN_USERNAME = 'nguoikhac';
let avatar = { source: 'PRESET', mediaId: FIXTURE_PRESETS[6]!.mediaId };

export function setFixtureNames(names: { displayName: string | null; username: string | null }) {
  displayName = names.displayName;
  username = names.username;
  usernameChangeableAt = null;
}

export const FIXTURE_PLAYERS = {
  [FAKE_PEOPLE.first]: {
    displayName: 'Lan Anh',
    username: 'lan.anh',
    joinedOn: '2026-11-03',
    avatar: { source: 'PRESET', mediaId: FIXTURE_PRESETS[2]!.mediaId },
  },
  [FAKE_PEOPLE.second]: {
    displayName: 'Minh Tú',
    username: 'minh.tu',
    joinedOn: '2026-12-01',
    avatar: { source: 'PRESET', mediaId: FIXTURE_PRESETS[13]!.mediaId },
  },
} as const;

export function setFixtureSignedUp() {
  verified = true;
  password = initialPassword;
  displayName = DISPLAY_NAME;
  username = 'nguoichoi.thu';
  usernameChangeableAt = null;
  avatar = { source: 'PRESET', mediaId: FIXTURE_PRESETS[6]!.mediaId };
}

export function hasFixtureAccess(request: IncomingMessage) {
  return (
    Boolean(refreshToken) &&
    request.headers.authorization === `Bearer browser-test-access-${generation}`
  );
}

function tokens() {
  generation += 1;
  refreshToken = `browser-test-refresh-${generation}`;
  return {
    sessionId: 'browser-test-session',
    revocationProof: 'browser-test-proof',
    accessToken: `browser-test-access-${generation}`,
    expiresIn: generation === 1 ? 3 : 900,
  };
}

function success(response: ServerResponse, result: unknown = { accepted: true }) {
  response
    .writeHead(200, { 'Content-Type': 'application/json' })
    .end(JSON.stringify({ code: 'SUCCESS', result }));
}

function fail(response: ServerResponse, status: number, code: string) {
  response
    .writeHead(status, { 'Content-Type': 'application/json' })
    .end(JSON.stringify({ code, message: 'Fixture error' }));
}

function profile() {
  return {
    id: 'test-player',
    email,
    displayName,
    username,
    usernameChangeableAt,
    emailVerified: verified,
    hasPassword: true,
    avatar,
    providerAvatarMediaId: FIXTURE_PROVIDER_AVATAR,
  };
}

export async function serveIdentityFixture(request: IncomingMessage, response: ServerResponse) {
  const path = request.url?.replace('/api/identity/v1/', '');
  if (path === 'auth/browser/oauth/providers' && request.method === 'GET') {
    success(response, { providers: ['GOOGLE', 'GITHUB'] });
    return;
  }
  if (path === 'me/identities' && request.method === 'GET') {
    if (request.headers.authorization !== `Bearer browser-test-access-${generation}`) {
      fail(response, 401, 'COMMON.UNAUTHENTICATED');
    } else {
      success(response, { identities: [] });
    }
    return;
  }
  const player = path?.match(/^players\/([^/]+)$/);
  if (player && request.method === 'GET') {
    identityCalls.push(path ?? '');
    if (!hasFixtureAccess(request)) {
      fail(response, 401, 'COMMON.UNAUTHENTICATED');
      return;
    }
    const id = decodeURIComponent(player[1] ?? '');
    const known = FIXTURE_PLAYERS[id as keyof typeof FIXTURE_PLAYERS];
    if (known) success(response, { id, ...known });
    else if (id === FAKE_PEOPLE.locked) fail(response, 403, 'IDENTITY.PLAYER_LOCKED');
    else fail(response, 404, 'IDENTITY.PLAYER_NOT_FOUND');
    return;
  }
  identityCalls.push(path ?? '');
  try {
    if (path === 'me') {
      assert.equal(request.headers.authorization, `Bearer browser-test-access-${generation}`);
      if (request.method === 'PATCH') {
        let raw = '';
        for await (const chunk of request) raw += chunk;
        displayName = JSON.parse(raw).displayName;
      } else {
        assert.equal(request.method, 'GET');
      }
      success(response, profile());
      return;
    }
    const availability = path?.match(/^usernames\/([^/]+)\/availability$/);
    if (availability) {
      assert.equal(request.method, 'GET');
      assert.ok(hasFixtureAccess(request));
      const wanted = decodeURIComponent(availability[1] ?? '');
      const taken = wanted === TAKEN_USERNAME;
      success(response, {
        username: wanted,
        available: !taken,
        reason: taken ? 'taken' : null,
      });
      return;
    }
    if (path === 'me/avatar/presets') {
      assert.equal(request.method, 'GET');
      assert.ok(hasFixtureAccess(request));
      success(response, { presets: FIXTURE_PRESETS });
      return;
    }
    if (path === 'me/avatar') {
      assert.equal(request.method, 'PUT');
      assert.ok(hasFixtureAccess(request));
      let raw = '';
      for await (const chunk of request) raw += chunk;
      const choice = JSON.parse(raw);
      if (choice.source === 'PRESET') {
        const preset = FIXTURE_PRESETS.find((item) => item.id === choice.presetId);
        assert.ok(preset);
        avatar = { source: 'PRESET', mediaId: preset.mediaId };
      } else if (choice.source === 'PROVIDER') {
        avatar = { source: 'PROVIDER', mediaId: FIXTURE_PROVIDER_AVATAR };
      } else {
        assert.equal(choice.source, 'UPLOAD');
        assert.ok(fixtureMediaExists(choice.mediaId));
        avatar = { source: 'UPLOAD', mediaId: choice.mediaId };
      }
      success(response, profile());
      return;
    }
    if (path === 'me/username') {
      assert.equal(request.method, 'PUT');
      assert.ok(hasFixtureAccess(request));
      let raw = '';
      for await (const chunk of request) raw += chunk;
      const next = JSON.parse(raw).username;
      if (username !== null && username !== next) {
        usernameChangeableAt = new Date(Date.now() + USERNAME_HOLD_MS).toISOString();
      }
      username = next;
      success(response, profile());
      return;
    }
    assert.equal(request.method, 'POST');
    let json = '';
    for await (const chunk of request) json += chunk;
    const body = JSON.parse(json);
    switch (path) {
      case 'auth/register':
        assert.deepEqual(body, { email, password: initialPassword });
        break;
      case 'auth/resend-verification':
      case 'auth/password/forgot':
        assert.deepEqual(body, { email });
        break;
      case 'auth/verify-email':
        assert.equal(body.email, email);
        if (body.code !== '091234') {
          fail(response, 400, 'IDENTITY.INVALID_OTP');
          return;
        }
        verified = true;
        break;
      case 'auth/browser/login':
        assert.match(String(request.headers['x-netverse-browser']), /^[A-Za-z0-9_-]{43}$/);
        if (!verified || body.email !== email || body.password !== password) {
          fail(response, 401, 'IDENTITY.INVALID_CREDENTIALS');
          return;
        }
        {
          const result = tokens();
          response.setHeader(
            'Set-Cookie',
            `__Host-nv-refresh=${refreshToken}; Path=/; HttpOnly; Secure; SameSite=Strict`,
          );
          success(response, result);
        }
        return;
      case 'auth/browser/csrf':
        if (
          !refreshToken ||
          !request.headers.cookie?.includes(`__Host-nv-refresh=${refreshToken}`)
        ) {
          fail(response, 401, 'IDENTITY.REFRESH_INVALID');
          return;
        }
        success(response, {
          sessionId: 'browser-test-session',
          csrfToken: 'browser-test-csrf',
          revocationProof: 'browser-test-proof',
          rotationPending: false,
        });
        return;
      case 'auth/browser/refresh':
        if (
          !refreshToken ||
          !request.headers.cookie?.includes(`__Host-nv-refresh=${refreshToken}`)
        ) {
          fail(response, 401, 'IDENTITY.REFRESH_INVALID');
          return;
        }
        assert.equal(request.headers['x-csrf-token'], 'browser-test-csrf');
        {
          const result = tokens();
          response.setHeader(
            'Set-Cookie',
            `__Host-nv-refresh=${refreshToken}; Path=/; HttpOnly; Secure; SameSite=Strict`,
          );
          success(response, result);
        }
        return;
      case 'auth/browser/logout':
        assert.equal(request.headers['x-csrf-token'], 'browser-test-csrf');
        assert.ok(request.headers.cookie?.includes(`__Host-nv-refresh=${refreshToken}`));
        response.setHeader(
          'Set-Cookie',
          '__Host-nv-refresh=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0',
        );
        refreshToken = '';
        break;
      case 'auth/browser/revoke':
        assert.deepEqual(body, { proof: 'browser-test-proof' });
        refreshToken = '';
        break;
      case 'auth/password/reset':
        assert.deepEqual(body, { email, code: '004322', newPassword: 'test-password-2' });
        password = body.newPassword;
        refreshToken = '';
        break;
      default:
        throw new Error(`Unexpected route: ${path}`);
    }
    success(response);
  } catch (error) {
    response.writeHead(500).end(String(error));
  }
}
