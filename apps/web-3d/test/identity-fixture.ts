import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';

export const identityCalls: string[] = [];
const email = 'player@example.test';
const displayName = 'Người chơi thử';
const initialPassword = 'test-password-1';
let password = initialPassword;
let verified = false;
let generation = 0;
let refreshToken = '';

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
  identityCalls.push(path ?? '');
  try {
    if (path === 'me') {
      assert.equal(request.method, 'GET');
      assert.equal(request.headers.authorization, `Bearer browser-test-access-${generation}`);
      success(response, {
        id: 'test-player',
        email,
        displayName,
        emailVerified: verified,
        hasPassword: true,
      });
      return;
    }
    assert.equal(request.method, 'POST');
    let json = '';
    for await (const chunk of request) json += chunk;
    const body = JSON.parse(json);
    switch (path) {
      case 'auth/register':
        assert.deepEqual(body, { email, displayName, password: initialPassword });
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
