import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { decodeJwt, decodeProtectedHeader } from 'jose';
import { assignedAvatarPreset, avatarPresetMediaId } from '@netverse/nest-kit';
import request from 'supertest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { IdentityCleanupJob } from '../src/modules/identity/jobs/identity-cleanup.job';
import { MediaEventIntakeService } from '../src/modules/identity/services/media-event-intake.service';
import { ProviderAvatarImportService } from '../src/modules/identity/services/provider-avatar-import.service';
import { PasswordService } from '../src/modules/identity/services/password.service';
import { SessionRepository } from '../src/modules/identity/repositories/session.repository';
import { TokenService } from '../src/modules/identity/services/token.service';
import {
  APPLE_CLIENT,
  APPLE_ISSUER,
  FACEBOOK_APP,
  FakeProfile,
  GOOGLE_CLIENT,
  GOOGLE_ISSUER,
} from './support/fake-social-providers';
import { BOOTSTRAP_ADMIN, createTestApp, TestApp } from './support/test-app';

const PASSWORD = 'correct-horse-battery';

interface Tokens {
  accessToken: string;
  refreshToken: string;
}

describe('identity', () => {
  let subject: TestApp;
  let prisma: PrismaService;
  const http = () => request(subject.app.getHttpServer());
  const email = () => `user-${randomUUID()}@identity.test`;
  const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

  beforeAll(async () => {
    subject = await createTestApp();
    prisma = subject.app.get(PrismaService);
  });

  afterAll(() => subject.close());

  beforeEach(() => {
    subject.social.failing = false;
  });

  async function register(address: string, password = PASSWORD): Promise<void> {
    await http().post('/v1/auth/register').send({ email: address, password }).expect(202);
  }

  function codeFor(address: string): string {
    return subject.otp.latestFor(address)?.code as string;
  }

  async function registerVerified(address: string = email(), password = PASSWORD): Promise<string> {
    await register(address, password);
    await http()
      .post('/v1/auth/verify-email')
      .send({ email: address, code: codeFor(address) })
      .expect(200);
    return address;
  }

  async function login(address: string, tenantId?: string, password = PASSWORD): Promise<Tokens> {
    const { body } = await http()
      .post('/v1/auth/login')
      .send({ email: address, password, tenantId })
      .expect(200);
    return body.result as Tokens;
  }

  const principalOf = (address: string) =>
    prisma.principal.findUniqueOrThrow({ where: { email: address } });
  const adminToken = async () =>
    (await login(BOOTSTRAP_ADMIN.email, undefined, BOOTSTRAP_ADMIN.password)).accessToken;

  async function createTenant(): Promise<string> {
    const admin = await adminToken();
    const slug = `t-${randomUUID().slice(0, 18)}`;
    const { body } = await http()
      .post('/v1/tenants')
      .set(bearer(admin))
      .send({ slug, name: slug })
      .expect(201);
    return body.result.id as string;
  }

  async function addRole(
    tenantId: string,
    name: string,
    permissions: string[] = [],
  ): Promise<void> {
    await http()
      .put(`/v1/tenants/${tenantId}/roles`)
      .set(bearer(await adminToken()))
      .send({ name, permissions })
      .expect(200);
  }

  async function addMember(tenantId: string, address: string, roles: string[] = []): Promise<void> {
    await http()
      .post(`/v1/tenants/${tenantId}/members`)
      .set(bearer(await adminToken()))
      .send({ email: address, roles })
      .expect(201);
  }

  describe('đăng ký và xác minh email', () => {
    it('đăng ký, xác minh rồi đăng nhập được', async () => {
      const address = await registerVerified();
      const tokens = await login(address);
      const { body } = await http().get('/v1/me').set(bearer(tokens.accessToken)).expect(200);
      expect(body.result).toMatchObject({ email: address, emailVerified: true, hasPassword: true });
    });

    it('chưa xác minh thì chưa đăng nhập được', async () => {
      const address = email();
      await register(address);
      const { body } = await http()
        .post('/v1/auth/login')
        .send({ email: address, password: PASSWORD })
        .expect(403);
      expect(body.code).toBe('IDENTITY.EMAIL_NOT_VERIFIED');
    });

    it('đăng ký email đã tồn tại trả cùng kết quả và không tạo thêm', async () => {
      const address = await registerVerified();
      const again = await http()
        .post('/v1/auth/register')
        .send({ email: address, password: 'another-password' })
        .expect(202);
      expect(again.body.result).toEqual({ accepted: true });
      expect(await prisma.principal.count({ where: { email: address } })).toBe(1);
      await login(address);
    });

    it('chuẩn hoá email về chữ thường', async () => {
      const address = email();
      await register(address.toUpperCase());
      expect(await prisma.principal.count({ where: { email: address } })).toBe(1);
    });

    it('đăng ký phát sự kiện cùng giao dịch', async () => {
      const address = email();
      await register(address);
      const { id } = await principalOf(address);
      expect(
        await prisma.outboxEvent.count({ where: { aggregateId: id, type: 'user.registered' } }),
      ).toBe(1);
    });

    it('sự kiện của tài khoản chỉ mang mã tài khoản và trạng thái, không mang email', async () => {
      const address = email();
      await register(address);
      const { id } = await principalOf(address);
      const events = await prisma.outboxEvent.findMany({ where: { aggregateId: id } });
      expect(events.length).toBeGreaterThan(0);
      for (const event of events) {
        expect(Object.keys(event.payload as object).sort()).toEqual(['principalId', 'status']);
        expect(JSON.stringify(event.payload)).not.toContain(address);
      }
    });

    it('không lưu mã OTP dạng rõ', async () => {
      const address = email();
      await register(address);
      const { id } = await principalOf(address);
      const stored = await prisma.otpCode.findFirstOrThrow({ where: { principalId: id } });
      expect(stored.codeHash).not.toBe(codeFor(address));
      expect(stored.codeHash).toHaveLength(64);
    });

    it('mã sai quá số lần thì mã đúng cũng hết hiệu lực', async () => {
      const address = email();
      await register(address);
      const good = codeFor(address);
      const wrong = good === '000000' ? '000001' : '000000';
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await http()
          .post('/v1/auth/verify-email')
          .send({ email: address, code: wrong })
          .expect(400);
      }
      const { body } = await http()
        .post('/v1/auth/verify-email')
        .send({ email: address, code: good })
        .expect(400);
      expect(body.code).toBe('IDENTITY.INVALID_OTP');
    });

    it('không dùng lại được mã đã dùng', async () => {
      const address = email();
      await register(address);
      const code = codeFor(address);
      await http().post('/v1/auth/verify-email').send({ email: address, code }).expect(200);
      await http().post('/v1/auth/verify-email').send({ email: address, code }).expect(400);
    });

    it('mã đúng nhưng đã hết hạn không xác minh tài khoản', async () => {
      const address = email();
      await register(address);
      const code = codeFor(address);
      const { id } = await principalOf(address);
      await prisma.otpCode.updateMany({
        where: { principalId: id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      const response = await http()
        .post('/v1/auth/verify-email')
        .send({ email: address, code })
        .expect(400);
      expect(response.body.code).toBe('IDENTITY.INVALID_OTP');
      expect((await principalOf(address)).emailVerifiedAt).toBeNull();
    });

    it('gửi đồng thời cùng một mã chỉ một request thành công', async () => {
      const address = email();
      await register(address);
      const code = codeFor(address);
      const responses = await Promise.all(
        Array.from({ length: 6 }, () =>
          http().post('/v1/auth/verify-email').send({ email: address, code }),
        ),
      );
      expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    });

    it('gửi lại trong thời gian chờ không sinh mã mới', async () => {
      const address = email();
      await register(address);
      const first = codeFor(address);
      const sentBefore = subject.otp.messages.length;
      await http().post('/v1/auth/resend-verification').send({ email: address }).expect(202);
      expect(subject.otp.messages.length).toBe(sentBefore);
      expect(codeFor(address)).toBe(first);
    });
  });

  describe('đăng nhập', () => {
    it('lỗi lưu refresh token hoàn tác thay thế phiên browser cũ', async () => {
      const address = await registerVerified();
      const browserId = randomBytes(32).toString('base64url');
      const headers = {
        origin: 'https://game.example.test',
        'x-netverse-request': '1',
        'x-netverse-browser': browserId,
      };
      const previous = await http()
        .post('/v1/auth/browser/login')
        .set(headers)
        .send({ email: address, password: PASSWORD })
        .expect(200);
      const sessionId = previous.body.result.sessionId as string;
      const principal = await principalOf(address);
      const before = await prisma.session.count({ where: { principalId: principal.id } });
      const sessions = subject.app.get(SessionRepository);
      const failure = jest
        .spyOn(sessions, 'createRefreshToken')
        .mockRejectedValueOnce(new Error('refresh insert failed'));
      try {
        await http()
          .post('/v1/auth/browser/login')
          .set(headers)
          .send({ email: address, password: PASSWORD })
          .expect(500);
      } finally {
        failure.mockRestore();
      }
      expect(await prisma.session.count({ where: { principalId: principal.id } })).toBe(before);
      expect(
        (await prisma.session.findUniqueOrThrow({ where: { id: sessionId } })).revokedAt,
      ).toBeNull();
      await http().get('/v1/me').set(bearer(previous.body.result.accessToken)).expect(200);
    });

    it('hai login đồng thời của cùng browser chỉ còn một phiên có hiệu lực', async () => {
      const first = await registerVerified();
      const second = await registerVerified();
      const browserId = randomBytes(32).toString('base64url');
      const headers = {
        origin: 'https://game.example.test',
        'x-netverse-request': '1',
        'x-netverse-browser': browserId,
      };
      const results = await Promise.all(
        [first, second].map((email) =>
          http().post('/v1/auth/browser/login').set(headers).send({ email, password: PASSWORD }),
        ),
      );
      expect(results.every((result) => [200, 401].includes(result.status))).toBe(true);
      const successful = results.filter((result) => result.status === 200);
      expect(successful.length).toBeGreaterThan(0);
      const statuses = await Promise.all(
        successful.map((result) =>
          http().get('/v1/me').set('Authorization', `Bearer ${result.body.result.accessToken}`),
        ),
      );
      expect(statuses.filter((result) => result.status === 200)).toHaveLength(1);
    });
    it('đổi tài khoản thu hồi phiên cookie cũ sau khi đăng nhập thành công', async () => {
      const firstAddress = await registerVerified();
      const secondAddress = await registerVerified();
      const headers = {
        origin: 'https://game.example.test',
        'x-netverse-request': '1',
        'x-netverse-browser': randomBytes(32).toString('base64url'),
      };
      await http()
        .post('/v1/auth/browser/login')
        .set(headers)
        .type('form')
        .send({ email: firstAddress, password: PASSWORD })
        .expect(403);
      const first = await http()
        .post('/v1/auth/browser/login')
        .set(headers)
        .send({ email: firstAddress, password: PASSWORD })
        .expect(200);
      await http()
        .post('/v1/auth/browser/login')
        .set({ origin: headers.origin, 'x-netverse-request': '1' })
        .send({ email: firstAddress, password: PASSWORD })
        .expect(403);
      const cookie =
        ((first.headers['set-cookie'] as unknown as string[])[0] ?? '').split(';')[0] ?? '';
      await http()
        .post('/v1/auth/browser/login')
        .set(headers)
        .set('Cookie', cookie)
        .send({ email: secondAddress, password: 'wrong-password' })
        .expect(401);
      await http()
        .get('/v1/me')
        .set('Authorization', `Bearer ${first.body.result.accessToken}`)
        .expect(200);
      const second = await http()
        .post('/v1/auth/browser/login')
        .set(headers)
        .set('Cookie', cookie)
        .send({ email: secondAddress, password: PASSWORD })
        .expect(200);
      await http()
        .get('/v1/me')
        .set('Authorization', `Bearer ${first.body.result.accessToken}`)
        .expect(401);
      await http()
        .get('/v1/me')
        .set('Authorization', `Bearer ${second.body.result.accessToken}`)
        .expect(200);
      const [secondId, secondExpiry] = (second.body.result.revocationProof as string).split('.');
      const oldPayload = `${secondId}.${secondExpiry}`;
      const oldSignature = createHmac('sha256', 'f'.repeat(32))
        .update(`revoke:${oldPayload}`)
        .digest('base64url');
      await http()
        .post('/v1/auth/browser/revoke')
        .set(headers)
        .send({ proof: `${oldPayload}.${oldSignature}` })
        .expect(200);
      await http()
        .get('/v1/me')
        .set('Authorization', `Bearer ${second.body.result.accessToken}`)
        .expect(401);
    });
    it('bằng chứng chỉ thu hồi đúng phiên và thử lại không cần cookie', async () => {
      const address = await registerVerified();
      const headers = {
        origin: 'https://game.example.test',
        'x-netverse-request': '1',
        'x-netverse-browser': randomBytes(32).toString('base64url'),
      };
      const login = await http()
        .post('/v1/auth/browser/login')
        .set(headers)
        .send({ email: address, password: PASSWORD })
        .expect(200);
      const proof = login.body.result.revocationProof as string;
      expect(proof).toEqual(expect.any(String));
      const expiredPayload = `${login.body.result.sessionId}.${Math.floor(Date.now() / 1000) - 1}`;
      const expiredSignature = createHmac('sha256', 'e'.repeat(32))
        .update(`revoke:${expiredPayload}`)
        .digest('base64url');
      const expiredProof = `${expiredPayload}.${expiredSignature}`;
      await http()
        .post('/v1/auth/browser/revoke')
        .set(headers)
        .send({ proof: expiredProof })
        .expect(403);
      const secondAddress = await registerVerified();
      const second = await http()
        .post('/v1/auth/browser/login')
        .set({ ...headers, 'x-netverse-browser': randomBytes(32).toString('base64url') })
        .send({ email: secondAddress, password: PASSWORD })
        .expect(200);
      const parts = proof.split('.');
      parts[0] = second.body.result.sessionId as string;
      await http()
        .post('/v1/auth/browser/revoke')
        .set(headers)
        .send({ proof: parts.join('.') })
        .expect(403);
      await http()
        .post('/v1/auth/browser/revoke')
        .set(headers)
        .send({ proof: `${proof}x` })
        .expect(403);
      await http()
        .post('/v1/auth/browser/revoke')
        .set({ ...headers, origin: 'https://evil.example.test' })
        .send({ proof })
        .expect(403);
      await http().get('/v1/me').set('Authorization', `Bearer ${proof}`).expect(401);
      await http().post('/v1/auth/browser/revoke').set(headers).send({ proof }).expect(200);
      await http().post('/v1/auth/browser/revoke').set(headers).send({ proof }).expect(200);
      await http()
        .post('/v1/auth/browser/revoke')
        .set(headers)
        .send({ proof: expiredProof })
        .expect(200);
      await http()
        .get('/v1/me')
        .set('Authorization', `Bearer ${second.body.result.accessToken}`)
        .expect(200);
      await http()
        .get('/v1/me')
        .set('Authorization', `Bearer ${login.body.result.accessToken}`)
        .expect(401);
    });
    it('phiên browser dùng cookie HttpOnly và từ chối CSRF', async () => {
      const address = await registerVerified();
      const browserHeaders = {
        origin: 'https://game.example.test',
        'x-netverse-request': '1',
        'x-netverse-browser': randomBytes(32).toString('base64url'),
      };
      await http()
        .post('/v1/auth/browser/login')
        .set({ ...browserHeaders, origin: 'https://evil.example.test' })
        .send({ email: address, password: PASSWORD })
        .expect(403);
      const loggedIn = await http()
        .post('/v1/auth/browser/login')
        .set(browserHeaders)
        .send({ email: address, password: PASSWORD })
        .expect(200);
      expect(loggedIn.body.result.refreshToken).toBeUndefined();
      const setCookie = (loggedIn.headers['set-cookie'] as string[] | undefined)?.[0] ?? '';
      expect(setCookie).toMatch(/__Host-nv-refresh=/);
      expect(setCookie).toMatch(/HttpOnly/i);
      expect(setCookie).toMatch(/Secure/i);
      expect(setCookie).toMatch(/SameSite=Strict/i);
      expect(setCookie).toMatch(/Path=\//i);
      const cookie = setCookie.split(';')[0] ?? '';
      const boot = await http()
        .post('/v1/auth/browser/csrf')
        .set(browserHeaders)
        .set('Cookie', cookie)
        .expect(200);
      const csrf = boot.body.result.csrfToken as string;
      await http()
        .post('/v1/auth/browser/refresh')
        .set(browserHeaders)
        .set('Cookie', cookie)
        .set('x-csrf-token', 'bad')
        .expect(403);
      const rotated = await http()
        .post('/v1/auth/browser/refresh')
        .set(browserHeaders)
        .set('Cookie', cookie)
        .set('x-csrf-token', csrf)
        .expect(200);
      expect(rotated.body.result.refreshToken).toBeUndefined();
      const nextCookie =
        ((rotated.headers['set-cookie'] as string[] | undefined)?.[0] ?? '').split(';')[0] ?? '';
      expect(nextCookie).not.toBe(cookie);
      const concurrentBootstrap = await http()
        .post('/v1/auth/browser/csrf')
        .set(browserHeaders)
        .set('Cookie', cookie)
        .expect(200);
      expect(concurrentBootstrap.body.result.rotationPending).toBe(true);
      await http()
        .post('/v1/auth/browser/refresh')
        .set(browserHeaders)
        .set('Cookie', cookie)
        .set('x-csrf-token', concurrentBootstrap.body.result.csrfToken as string)
        .expect(401);
      await http()
        .post('/v1/auth/browser/logout')
        .set(browserHeaders)
        .set('Cookie', nextCookie)
        .set('x-csrf-token', csrf)
        .expect(200);
      await http()
        .post('/v1/auth/browser/refresh')
        .set(browserHeaders)
        .set('Cookie', nextCookie)
        .set('x-csrf-token', csrf)
        .expect(401);
    });

    it('access token hết hạn vẫn làm mới được cùng phiên browser', async () => {
      const address = await registerVerified();
      const shortAccess = await createTestApp({ ACCESS_TOKEN_TTL_SECONDS: '1' });
      const client = () => request(shortAccess.app.getHttpServer());
      const headers = {
        origin: 'https://game.example.test',
        'x-netverse-request': '1',
        'x-netverse-browser': randomBytes(32).toString('base64url'),
      };
      try {
        const loggedIn = await client()
          .post('/v1/auth/browser/login')
          .set(headers)
          .send({ email: address, password: PASSWORD })
          .expect(200);
        const token = loggedIn.body.result.accessToken as string;
        const { exp, sub } = decodeJwt(token);
        if (!exp) throw new Error('Missing access token expiry');
        const cookie = loggedIn.headers['set-cookie']?.[0]?.split(';')[0] ?? '';
        await new Promise((resolve) =>
          setTimeout(resolve, Math.max(0, exp * 1000 - Date.now()) + 50),
        );
        await client().get('/v1/me').set(bearer(token)).expect(401);
        const boot = await client()
          .post('/v1/auth/browser/csrf')
          .set(headers)
          .set('cookie', cookie)
          .expect(200);
        const result = await client()
          .post('/v1/auth/browser/refresh')
          .set(headers)
          .set('cookie', cookie)
          .set('x-csrf-token', boot.body.result.csrfToken)
          .expect(200);
        expect(result.body.result.sessionId).toBe(loggedIn.body.result.sessionId);
        expect(decodeJwt(result.body.result.accessToken).sub).toBe(sub);
      } finally {
        await shortAccess.close();
      }
    });

    it('hết phiên browser từ chối cả cookie refresh và access token còn hạn', async () => {
      const email = await registerVerified();
      const headers = {
        origin: 'https://game.example.test',
        'x-netverse-request': '1',
        'x-netverse-browser': randomBytes(32).toString('base64url'),
      };
      const login = await http()
        .post('/v1/auth/browser/login')
        .set(headers)
        .send({ email, password: PASSWORD })
        .expect(200);
      const cookie = login.headers['set-cookie']?.[0]?.split(';')[0] ?? '';
      const accessToken = login.body.result.accessToken as string;
      const boot = await http()
        .post('/v1/auth/browser/csrf')
        .set(headers)
        .set('cookie', cookie)
        .expect(200);
      const currentId = login.body.result.sessionId as string;
      await http().get('/v1/me').set(bearer(accessToken)).expect(200);
      await prisma.session.update({
        where: { id: currentId },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await http().get('/v1/me').set(bearer(accessToken)).expect(401);
      await http().post('/v1/auth/browser/csrf').set(headers).set('cookie', cookie).expect(401);
      await http()
        .post('/v1/auth/browser/refresh')
        .set(headers)
        .set('cookie', cookie)
        .set('x-csrf-token', boot.body.result.csrfToken)
        .expect(401);
      const next = await http()
        .post('/v1/auth/browser/login')
        .set(headers)
        .set('cookie', cookie)
        .send({ email, password: PASSWORD })
        .expect(200);
      expect(next.body.result.sessionId).not.toBe(currentId);
      expect(decodeJwt(next.body.result.accessToken).sub).toBe(decodeJwt(accessToken).sub);
    });

    it('sai mật khẩu và không có tài khoản trả cùng một lỗi', async () => {
      const address = await registerVerified();
      const wrong = await http()
        .post('/v1/auth/login')
        .send({ email: address, password: 'wrong-password' })
        .expect(401);
      const missing = await http()
        .post('/v1/auth/login')
        .send({ email: email(), password: 'wrong-password' })
        .expect(401);
      expect(wrong.body.code).toBe('IDENTITY.INVALID_CREDENTIALS');
      expect(missing.body.code).toBe(wrong.body.code);
      expect(missing.body.message).toBe(wrong.body.message);
    });

    it('khoá tạm sau nhiều lần sai, kể cả khi sau đó nhập đúng', async () => {
      const address = await registerVerified();
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await http()
          .post('/v1/auth/login')
          .send({ email: address, password: 'wrong-password' })
          .expect(401);
      }
      await http().post('/v1/auth/login').send({ email: address, password: PASSWORD }).expect(401);
      expect((await principalOf(address)).lockedUntil).not.toBeNull();
    });

    it('khoá tạm sau các lần nhập sai đồng thời', async () => {
      const address = await registerVerified();
      const results = await Promise.all(
        Array.from({ length: 3 }, () =>
          http().post('/v1/auth/login').send({ email: address, password: 'wrong-password' }),
        ),
      );
      expect(results.map((result) => result.status)).toEqual([401, 401, 401]);
      expect((await principalOf(address)).lockedUntil).not.toBeNull();
      await http().post('/v1/auth/login').send({ email: address, password: PASSWORD }).expect(401);
    });

    it('không cấp phiên khi tài khoản bị khoá trong lúc kiểm mật khẩu', async () => {
      const address = await registerVerified();
      const passwords = subject.app.get(PasswordService);
      const compare = passwords.matches.bind(passwords);
      let release!: () => void;
      let signal!: () => void;
      const waiting = new Promise<void>((resolve) => {
        signal = resolve;
      });
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const spy = jest.spyOn(passwords, 'matches').mockImplementation(async (password, hash) => {
        const valid = await compare(password, hash);
        if (password === PASSWORD) {
          signal();
          await gate;
        }
        return valid;
      });
      try {
        const loginAttempt = http()
          .post('/v1/auth/login')
          .send({ email: address, password: PASSWORD })
          .then((result) => result);
        await waiting;
        await Promise.all(
          Array.from({ length: 3 }, () =>
            http().post('/v1/auth/login').send({ email: address, password: 'wrong-password' }),
          ),
        );
        release();
        expect((await loginAttempt).status).toBe(401);
        expect(
          await prisma.session.count({ where: { principalId: (await principalOf(address)).id } }),
        ).toBe(0);
      } finally {
        release();
        spy.mockRestore();
      }
    });

    it('đăng nhập đúng xoá bộ đếm sai', async () => {
      const address = await registerVerified();
      await http()
        .post('/v1/auth/login')
        .send({ email: address, password: 'wrong-password' })
        .expect(401);
      await login(address);
      expect((await principalOf(address)).failedLogins).toBe(0);
    });

    it('ghi audit cả thành công lẫn thất bại', async () => {
      const address = await registerVerified();
      const { id } = await principalOf(address);
      await http()
        .post('/v1/auth/login')
        .send({ email: address, password: 'wrong-password' })
        .expect(401);
      await login(address);
      const rows = await prisma.auditLog.findMany({
        where: { actorSubject: id, action: 'auth.login' },
      });
      expect(rows.map((row) => row.outcome).sort()).toEqual(['FAILURE', 'SUCCESS']);
    });

    it('tài khoản bị khoá không đăng nhập được', async () => {
      const address = await registerVerified();
      const { id } = await principalOf(address);
      await http()
        .post(`/v1/admin/principals/${id}/suspend`)
        .set(bearer(await adminToken()))
        .expect(204);
      const { body } = await http()
        .post('/v1/auth/login')
        .send({ email: address, password: PASSWORD })
        .expect(403);
      expect(body.code).toBe('IDENTITY.ACCOUNT_SUSPENDED');
    });
  });

  describe('token', () => {
    it('ký RS256 với đủ claim, không có mật khẩu hay email', async () => {
      const tokens = await login(await registerVerified());
      expect(decodeProtectedHeader(tokens.accessToken).alg).toBe('RS256');
      const claims = decodeJwt(tokens.accessToken);
      expect(claims).toMatchObject({ iss: 'https://issuer.test', roles: [], ver: 0 });
      expect(typeof claims.sid).toBe('string');
      expect(claims.email).toBeUndefined();
    });

    it('jwks công khai không chứa phần riêng tư', async () => {
      const { body } = await http().get('/.well-known/jwks.json').expect(200);
      expect(body.keys.length).toBeGreaterThan(0);
      for (const key of body.keys) {
        expect(key).not.toHaveProperty('d');
        expect(key).not.toHaveProperty('p');
      }
    });

    it('khoá riêng được mã hoá trong database', async () => {
      const key = await prisma.signingKey.findFirstOrThrow({ where: { status: 'ACTIVE' } });
      expect(key.privateKeyEnc).not.toContain('PRIVATE KEY');
      expect(key.privateKeyEnc.split('.')).toHaveLength(3);
    });

    it('xoay khoá: token cũ vẫn hợp lệ, token mới dùng khoá mới', async () => {
      const before = await login(await registerVerified());
      const { body } = await http()
        .post('/v1/admin/keys/rotate')
        .set(bearer(await adminToken()))
        .expect(200);
      await http().get('/v1/me').set(bearer(before.accessToken)).expect(200);
      const after = await login(await registerVerified());
      expect(decodeProtectedHeader(after.accessToken).kid).toBe(body.result.activeKid);
      await http().get('/v1/me').set(bearer(after.accessToken)).expect(200);
    });

    it('chỉ quản trị nền tảng mới xoay được khoá', async () => {
      const tokens = await login(await registerVerified());
      await http().post('/v1/admin/keys/rotate').set(bearer(tokens.accessToken)).expect(403);
    });

    it('hai lần khởi tạo không sinh hai khoá đang hoạt động', async () => {
      expect(await prisma.signingKey.count({ where: { status: 'ACTIVE' } })).toBe(1);
    });
  });

  describe('làm mới và thu hồi phiên', () => {
    const refresh = (refreshToken: string) =>
      http().post('/v1/auth/refresh').send({ refreshToken });
    const ageRefreshUse = async (refreshToken: string) => {
      const { createHash } = await import('node:crypto');
      const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
      await prisma.refreshToken.update({
        where: { tokenHash },
        data: { usedAt: new Date(Date.now() - 60_000) },
      });
    };

    it('đổi được refresh token mới và token mới dùng được', async () => {
      const first = await login(await registerVerified());
      const { body } = await refresh(first.refreshToken).expect(200);
      expect(body.result.refreshToken).not.toBe(first.refreshToken);
      await http().get('/v1/me').set(bearer(body.result.accessToken)).expect(200);
    });

    it('dùng lại token cũ sau thời gian ân hạn thì thu hồi cả phiên', async () => {
      const first = await login(await registerVerified());
      const { body: rotated } = await refresh(first.refreshToken).expect(200);
      await ageRefreshUse(first.refreshToken);
      const replay = await refresh(first.refreshToken).expect(401);
      expect(replay.body.code).toBe('IDENTITY.REFRESH_REUSED');
      await refresh(rotated.result.refreshToken).expect(401);
    });

    it('dùng lại ngay trong thời gian ân hạn không giết phiên', async () => {
      const first = await login(await registerVerified());
      const { body: rotated } = await refresh(first.refreshToken).expect(200);
      const retry = await refresh(first.refreshToken).expect(401);
      expect(retry.body.code).toBe('IDENTITY.REFRESH_INVALID');
      await refresh(rotated.result.refreshToken).expect(200);
    });

    it('refresh đồng thời chỉ một request thành công', async () => {
      const first = await login(await registerVerified());
      const responses = await Promise.all(
        Array.from({ length: 5 }, () => refresh(first.refreshToken)),
      );
      expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    });

    it('token lạ bị từ chối', async () => {
      await refresh('x'.repeat(43)).expect(401);
    });

    it('không làm mới phiên đã bị thu hồi sau khi đọc token', async () => {
      const address = await registerVerified();
      const tokens = await login(address);
      const repository = subject.app.get(SessionRepository);
      const find = repository.findRefresh.bind(repository);
      let release!: () => void;
      let signal!: () => void;
      const waiting = new Promise<void>((resolve) => {
        signal = resolve;
      });
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      let first = true;
      const spy = jest.spyOn(repository, 'findRefresh').mockImplementation(async (hash) => {
        const result = await find(hash);
        if (first) {
          first = false;
          signal();
          await gate;
        }
        return result;
      });
      try {
        const attempt = refresh(tokens.refreshToken).then((result) => result);
        await waiting;
        await http()
          .post('/v1/auth/logout')
          .send({ refreshToken: tokens.refreshToken })
          .expect(200);
        release();
        expect((await attempt).status).toBe(401);
      } finally {
        release();
        spy.mockRestore();
      }
    });

    it('đăng xuất làm access token và refresh token hết hiệu lực ngay', async () => {
      const tokens = await login(await registerVerified());
      await http().post('/v1/auth/logout').send({ refreshToken: tokens.refreshToken }).expect(200);
      const { body } = await http().get('/v1/me').set(bearer(tokens.accessToken)).expect(401);
      expect(body.code).toBe('IDENTITY.SESSION_REVOKED');
      await refresh(tokens.refreshToken).expect(401);
    });

    it('xem và thu hồi một phiên khác', async () => {
      const address = await registerVerified();
      const first = await login(address);
      const second = await login(address);
      const { body } = await http()
        .get('/v1/me/sessions')
        .set(bearer(second.accessToken))
        .expect(200);
      expect(body.result.sessions).toHaveLength(2);
      const other = body.result.sessions.find((session: { current: boolean }) => !session.current);
      await http()
        .delete(`/v1/me/sessions/${other.id}`)
        .set(bearer(second.accessToken))
        .expect(204);
      await http().get('/v1/me').set(bearer(first.accessToken)).expect(401);
      await http().get('/v1/me').set(bearer(second.accessToken)).expect(200);
    });

    it('không thu hồi được phiên của người khác', async () => {
      const victim = await login(await registerVerified());
      const attacker = await login(await registerVerified());
      const sid = decodeJwt(victim.accessToken).sid as string;
      await http().delete(`/v1/me/sessions/${sid}`).set(bearer(attacker.accessToken)).expect(404);
      await http().get('/v1/me').set(bearer(victim.accessToken)).expect(200);
    });

    it('đăng xuất mọi nơi vô hiệu tất cả token', async () => {
      const address = await registerVerified();
      const first = await login(address);
      const second = await login(address);
      await http().post('/v1/me/logout-all').set(bearer(first.accessToken)).expect(200);
      await http().get('/v1/me').set(bearer(second.accessToken)).expect(401);
      await refresh(second.refreshToken).expect(401);
    });

    it('token mang phiên bản cũ bị từ chối dù phiên còn sống', async () => {
      const address = await registerVerified();
      const tokens = await login(address);
      await prisma.principal.update({
        where: { email: address },
        data: { tokenVersion: { increment: 1 } },
      });
      const { body } = await http().get('/v1/me').set(bearer(tokens.accessToken)).expect(401);
      expect(body.code).toBe('IDENTITY.SESSION_REVOKED');
    });

    it('khoá tài khoản vô hiệu token đang dùng và phát sự kiện', async () => {
      const address = await registerVerified();
      const tokens = await login(address);
      const { id } = await principalOf(address);
      await http()
        .post(`/v1/admin/principals/${id}/suspend`)
        .set(bearer(await adminToken()))
        .expect(204);
      await http().get('/v1/me').set(bearer(tokens.accessToken)).expect(401);
      expect(
        await prisma.outboxEvent.count({ where: { aggregateId: id, type: 'user.deactivated' } }),
      ).toBe(1);
    });

    it('dọn phiên đã hết hạn', async () => {
      const address = await registerVerified();
      const tokens = await login(address);
      const sid = decodeJwt(tokens.accessToken).sid as string;
      await prisma.session.update({
        where: { id: sid },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await subject.app.get(IdentityCleanupJob, { strict: false }).runOnce();
      expect(await prisma.session.findUnique({ where: { id: sid } })).toBeNull();
    });

    it('dọn OTP hết hạn và giữ OTP còn hiệu lực', async () => {
      const expiredAddress = email();
      const activeAddress = email();
      await register(expiredAddress);
      await register(activeAddress);
      const expired = await principalOf(expiredAddress);
      const active = await principalOf(activeAddress);
      const marked = await prisma.otpCode.updateMany({
        where: { principalId: expired.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      expect(marked.count).toBe(1);
      await subject.app.get(IdentityCleanupJob, { strict: false }).runOnce();
      expect(await prisma.otpCode.count({ where: { principalId: expired.id } })).toBe(0);
      expect(await prisma.otpCode.count({ where: { principalId: active.id } })).toBe(1);
    });

    it('không dọn khi tiến trình khác giữ khóa, sau đó dọn được', async () => {
      const address = await registerVerified();
      const tokens = await login(address);
      const sid = decodeJwt(tokens.accessToken).sid as string;
      await prisma.session.update({
        where: { id: sid },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      let acquired!: () => void;
      let release!: () => void;
      const locked = new Promise<void>((resolve) => {
        acquired = resolve;
      });
      const wait = new Promise<void>((resolve) => {
        release = resolve;
      });
      const blocking = prisma.$transaction(async (transaction) => {
        await transaction.$queryRaw`SELECT pg_advisory_xact_lock(7202::bigint)::text`;
        acquired();
        await wait;
      });
      await locked;
      try {
        expect(await subject.app.get(IdentityCleanupJob, { strict: false }).runOnce()).toBe(0);
        expect(await prisma.session.findUnique({ where: { id: sid } })).not.toBeNull();
      } finally {
        release();
        await blocking;
      }
      await subject.app.get(IdentityCleanupJob, { strict: false }).runOnce();
      expect(await prisma.session.findUnique({ where: { id: sid } })).toBeNull();
    });

    it('dọn liên kết browser đã hết hạn và giữ liên kết còn hiệu lực', async () => {
      const expired = randomBytes(32).toString('hex');
      const active = randomBytes(32).toString('hex');
      await prisma.browserSessionBinding.createMany({
        data: [
          { browserHash: expired, expiresAt: new Date(Date.now() - 1000) },
          { browserHash: active, expiresAt: new Date(Date.now() + 60000) },
        ],
      });
      await subject.app.get(IdentityCleanupJob, { strict: false }).runOnce();
      expect(
        await prisma.browserSessionBinding.findUnique({ where: { browserHash: expired } }),
      ).toBeNull();
      expect(
        await prisma.browserSessionBinding.findUnique({ where: { browserHash: active } }),
      ).not.toBeNull();
    });
  });

  describe('mật khẩu', () => {
    it('quên mật khẩu trả cùng kết quả dù email không tồn tại', async () => {
      const sentBefore = subject.otp.messages.length;
      const { body } = await http()
        .post('/v1/auth/password/forgot')
        .send({ email: email() })
        .expect(202);
      expect(body.result).toEqual({ accepted: true });
      expect(subject.otp.messages.length).toBe(sentBefore);
    });

    it('đặt lại mật khẩu xong thì mọi phiên cũ hết hiệu lực', async () => {
      const address = await registerVerified();
      const old = await login(address);
      await prisma.otpCode.deleteMany({ where: { principal: { email: address } } });
      await http().post('/v1/auth/password/forgot').send({ email: address }).expect(202);
      await http()
        .post('/v1/auth/password/reset')
        .send({ email: address, code: codeFor(address), newPassword: 'brand-new-password' })
        .expect(200);
      await http().get('/v1/me').set(bearer(old.accessToken)).expect(401);
      await http().post('/v1/auth/login').send({ email: address, password: PASSWORD }).expect(401);
      await login(address, undefined, 'brand-new-password');
    });

    it('chỉ đặt lại được một lần và giữ tài khoản khi gửi hai yêu cầu cùng lúc', async () => {
      const address = await registerVerified();
      const old = await login(address);
      await http().post('/v1/auth/password/forgot').send({ email: address }).expect(202);
      const code = codeFor(address);
      const outcomes = await Promise.all(
        ['changed-password-a', 'changed-password-b'].map((newPassword) =>
          http().post('/v1/auth/password/reset').send({ email: address, code, newPassword }),
        ),
      );
      expect(outcomes.map((result) => result.status).sort()).toEqual([200, 400]);
      await http().get('/v1/me').set(bearer(old.accessToken)).expect(401);
      expect((await principalOf(address)).id).toBe(decodeJwt(old.accessToken).sub);
    });

    it('đổi mật khẩu phải đúng mật khẩu hiện tại', async () => {
      const tokens = await login(await registerVerified());
      await http()
        .post('/v1/me/password')
        .set(bearer(tokens.accessToken))
        .send({ currentPassword: 'wrong', newPassword: 'brand-new-password' })
        .expect(401);
      await http()
        .post('/v1/me/password')
        .set(bearer(tokens.accessToken))
        .send({ currentPassword: PASSWORD, newPassword: 'brand-new-password' })
        .expect(200);
      await http().get('/v1/me').set(bearer(tokens.accessToken)).expect(401);
      await http().post('/v1/auth/refresh').send({ refreshToken: tokens.refreshToken }).expect(401);
    });

    it('từ chối mật khẩu quá ngắn', async () => {
      await http()
        .post('/v1/auth/register')
        .send({ email: email(), password: 'short' })
        .expect(400);
    });
  });

  describe('một tài khoản nhiều tenant', () => {
    it('cùng email ở hai tenant là một tài khoản, vai trò theo từng tenant', async () => {
      const address = await registerVerified();
      const [tenantA, tenantB] = [await createTenant(), await createTenant()];
      await addRole(tenantA, 'editor', ['media:write']);
      await addRole(tenantB, 'viewer', ['media:read']);
      await addMember(tenantA, address, ['editor']);
      await addMember(tenantB, address, ['viewer']);

      expect(await prisma.principal.count({ where: { email: address } })).toBe(1);
      const inA = decodeJwt((await login(address, tenantA)).accessToken);
      const inB = decodeJwt((await login(address, tenantB)).accessToken);
      expect(inA).toMatchObject({
        tenant_id: tenantA,
        roles: ['editor'],
        permissions: ['media:write'],
      });
      expect(inB).toMatchObject({
        tenant_id: tenantB,
        roles: ['viewer'],
        permissions: ['media:read'],
      });
      expect(inA.sub).toBe(inB.sub);
    });

    it('không đăng nhập được vào tenant mình không thuộc', async () => {
      const address = await registerVerified();
      const tenant = await createTenant();
      const { body } = await http()
        .post('/v1/auth/login')
        .send({ email: address, password: PASSWORD, tenantId: tenant })
        .expect(403);
      expect(body.code).toBe('IDENTITY.NOT_A_MEMBER');
    });

    it('chuyển tenant cấp token mới theo vai trò tenant đó', async () => {
      const address = await registerVerified();
      const tenant = await createTenant();
      await addRole(tenant, 'editor');
      await addMember(tenant, address, ['editor']);
      const tokens = await login(address);
      const { body } = await http()
        .post('/v1/auth/switch-tenant')
        .set(bearer(tokens.accessToken))
        .send({ tenantId: tenant })
        .expect(200);
      expect(decodeJwt(body.result.accessToken)).toMatchObject({
        tenant_id: tenant,
        roles: ['editor'],
      });
    });

    it('không chuyển tenant khi phiên nguồn bị thu hồi trong lúc xử lý', async () => {
      const address = await registerVerified();
      const tenant = await createTenant();
      await addMember(tenant, address);
      const tokens = await login(address);
      const service = subject.app.get(TokenService);
      const start = service.startSession.bind(service);
      let release!: () => void;
      let signal!: () => void;
      const waiting = new Promise<void>((resolve) => {
        signal = resolve;
      });
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const spy = jest.spyOn(service, 'startSession').mockImplementation(async (...args) => {
        signal();
        await gate;
        return start(...args);
      });
      try {
        const attempt = http()
          .post('/v1/auth/switch-tenant')
          .set(bearer(tokens.accessToken))
          .send({ tenantId: tenant })
          .then((result) => result);
        await waiting;
        await http()
          .post('/v1/auth/logout')
          .send({ refreshToken: tokens.refreshToken })
          .expect(200);
        release();
        expect((await attempt).status).toBe(401);
      } finally {
        release();
        spy.mockRestore();
      }
    });

    it('bị gỡ khỏi tenant thì phiên trong tenant đó chấm dứt', async () => {
      const address = await registerVerified();
      const tenant = await createTenant();
      await addMember(tenant, address);
      const tokens = await login(address, tenant);
      const { id } = await principalOf(address);
      await http()
        .delete(`/v1/tenants/${tenant}/members/${id}`)
        .set(bearer(await adminToken()))
        .expect(204);
      await http().get('/v1/me').set(bearer(tokens.accessToken)).expect(401);
      await http().post('/v1/auth/refresh').send({ refreshToken: tokens.refreshToken }).expect(401);
    });

    it('tenant bị đình chỉ thì không đăng nhập vào được', async () => {
      const address = await registerVerified();
      const tenant = await createTenant();
      await addMember(tenant, address);
      await http()
        .patch(`/v1/tenants/${tenant}`)
        .set(bearer(await adminToken()))
        .send({ status: 'SUSPENDED' })
        .expect(200);
      await http()
        .post('/v1/auth/login')
        .send({ email: address, password: PASSWORD, tenantId: tenant })
        .expect(403);
    });

    it('đổi vai trò phát sự kiện', async () => {
      const address = await registerVerified();
      const tenant = await createTenant();
      await addRole(tenant, 'editor');
      await addMember(tenant, address);
      const { id } = await principalOf(address);
      await http()
        .put(`/v1/tenants/${tenant}/members/${id}/roles`)
        .set(bearer(await adminToken()))
        .send({ roles: ['editor'] })
        .expect(200);
      expect(
        await prisma.outboxEvent.count({
          where: { aggregateId: id, tenantId: tenant, type: 'role.changed' },
        }),
      ).toBe(1);
    });

    it('gán vai trò không tồn tại bị từ chối', async () => {
      const address = await registerVerified();
      const tenant = await createTenant();
      const { body } = await http()
        .post(`/v1/tenants/${tenant}/members`)
        .set(bearer(await adminToken()))
        .send({ email: address, roles: ['ghost'] })
        .expect(400);
      expect(body.code).toBe('IDENTITY.ROLE_NOT_FOUND');
    });
  });

  describe('phân quyền quản trị tenant', () => {
    async function tenantAdmin(tenant: string): Promise<string> {
      const address = await registerVerified();
      await addRole(tenant, 'admin');
      await addMember(tenant, address, ['admin']);
      return (await login(address, tenant)).accessToken;
    }

    it('admin tenant quản lý được thành viên tenant mình', async () => {
      const tenant = await createTenant();
      const token = await tenantAdmin(tenant);
      await http().get(`/v1/tenants/${tenant}/members`).set(bearer(token)).expect(200);
    });

    it('admin tenant này không đụng được tenant khác', async () => {
      const [mine, other] = [await createTenant(), await createTenant()];
      const token = await tenantAdmin(mine);
      await http().get(`/v1/tenants/${other}/members`).set(bearer(token)).expect(403);
      await http()
        .put(`/v1/tenants/${other}/roles`)
        .set(bearer(token))
        .send({ name: 'hacked' })
        .expect(403);
    });

    it('admin tenant không tạo được tenant và không khoá được tài khoản', async () => {
      const tenant = await createTenant();
      const token = await tenantAdmin(tenant);
      await http()
        .post('/v1/tenants')
        .set(bearer(token))
        .send({ slug: 'nope-tenant', name: 'x' })
        .expect(403);
      await http()
        .post(`/v1/admin/principals/${randomUUID()}/suspend`)
        .set(bearer(token))
        .expect(403);
    });

    it('admin tenant không tạo được vai trò trùng tên vai trò nền tảng', async () => {
      const tenant = await createTenant();
      const token = await tenantAdmin(tenant);
      const { body } = await http()
        .put(`/v1/tenants/${tenant}/roles`)
        .set(bearer(token))
        .send({ name: 'platform_admin' })
        .expect(400);
      expect(body.code).toBe('IDENTITY.ROLE_NAME_RESERVED');
    });

    it('vai trò mang tên nền tảng có sẵn trong dữ liệu không vào token và không mở quyền nền tảng', async () => {
      const tenant = await createTenant();
      const address = await registerVerified();
      await addRole(tenant, 'staff');
      await addMember(tenant, address, ['staff']);
      await prisma.role.updateMany({
        where: { tenantId: tenant, name: 'staff' },
        data: { name: 'platform_admin' },
      });
      const token = (await login(address, tenant)).accessToken;
      expect(decodeJwt(token).roles).toEqual([]);
      await http()
        .post('/v1/tenants')
        .set(bearer(token))
        .send({ slug: 'escalated-tenant', name: 'x' })
        .expect(403);
    });

    it('trùng slug tenant bị từ chối', async () => {
      const admin = await adminToken();
      const slug = `t-${randomUUID().slice(0, 18)}`;
      await http().post('/v1/tenants').set(bearer(admin)).send({ slug, name: 'a' }).expect(201);
      const { body } = await http()
        .post('/v1/tenants')
        .set(bearer(admin))
        .send({ slug, name: 'b' })
        .expect(409);
      expect(body.code).toBe('IDENTITY.TENANT_SLUG_TAKEN');
    });
  });

  describe('đăng nhập mạng xã hội', () => {
    const social = (provider: string, credential: string, extra: object = {}) =>
      http()
        .post(`/v1/auth/social/${provider}`)
        .send({ credential, ...extra });
    const profile = (overrides: Partial<FakeProfile> = {}): FakeProfile => ({
      id: String(Math.floor(Math.random() * 1e12)),
      email: email(),
      name: 'Social User',
      ...overrides,
    });
    const googleToken = (value: FakeProfile) =>
      subject.social.idToken(GOOGLE_ISSUER, GOOGLE_CLIENT, value);

    describe('nhập ảnh Google hoặc GitHub', () => {
      const PNG = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      );
      const importPending = () => subject.app.get(ProviderAvatarImportService).importPending();

      async function signUpWithPhoto(avatarUrl: string) {
        const code = `gh-photo-${randomUUID()}`;
        subject.social.githubCodes.set(code, profile({ avatarUrl }));
        const { body } = await social('GITHUB', code).expect(200);
        const token = body.result.accessToken as string;
        const id = decodeJwt(token).sub as string;
        return { id, token };
      }

      const publicAvatar = async (id: string, token: string) =>
        (await http().get(`/v1/players/${id}`).set(bearer(token)).expect(200)).body.result.avatar;

      it('tải ảnh một lần về kho Netverse, ảnh nhà cung cấp thắng ảnh gán sẵn', async () => {
        const path = `/photos/${randomUUID()}.png`;
        subject.social.photos.set(path, { contentType: 'image/png', body: PNG });
        const me = await signUpWithPhoto(`${subject.social.baseUrl}${path}`);
        expect((await publicAvatar(me.id, me.token)).source).toBe('PRESET');

        await importPending();

        const imported = subject.media.imports.at(-1);
        expect(imported).toEqual({ subject: me.id, contentType: 'image/png', bytes: PNG.length });
        const avatar = await publicAvatar(me.id, me.token);
        expect(avatar.source).toBe('PROVIDER');
        const row = await prisma.principal.findUniqueOrThrow({ where: { id: me.id } });
        expect(row).toMatchObject({ providerAvatarMediaId: avatar.mediaId, avatarUrl: null });
        const before = subject.social.photoRequests.length;
        await importPending();
        expect(subject.social.photoRequests.length).toBe(before);
      });

      const photoAt = () => {
        const path = `/photos/${randomUUID()}.png`;
        subject.social.photos.set(path, { contentType: 'image/png', body: PNG });
        return `${subject.social.baseUrl}${path}`;
      };

      it('đăng ký bằng email rồi liên kết GitHub thì nhập ảnh GitHub như lúc đăng ký', async () => {
        const address = await registerVerified();
        const current = await login(address);
        const id = decodeJwt(current.accessToken).sub as string;
        const code = `gh-link-photo-${randomUUID()}`;
        subject.social.githubCodes.set(code, profile({ email: email(), avatarUrl: photoAt() }));
        await http()
          .post('/v1/me/identities/GITHUB')
          .set(bearer(current.accessToken))
          .send({ credential: code })
          .expect(200);

        await importPending();

        expect(subject.media.imports.at(-1)).toMatchObject({ subject: id });
        expect((await publicAvatar(id, current.accessToken)).source).toBe('PROVIDER');
      });

      it('xác nhận gộp GitHub trên web vào tài khoản email cũ thì nhập ảnh GitHub', async () => {
        const address = await registerVerified();
        const code = `gh-confirm-photo-${randomUUID()}`;
        subject.social.githubCodes.set(code, profile({ email: address, avatarUrl: photoAt() }));
        const headers = {
          origin: 'https://game.example.test',
          'x-netverse-request': '1',
          'x-netverse-browser': randomBytes(32).toString('base64url'),
        };
        const start = await http()
          .post('/v1/auth/browser/oauth/start/GITHUB')
          .set(headers)
          .send({})
          .expect(200);
        const state = new URL(start.body.result.url).searchParams.get('state');
        await http()
          .post('/v1/auth/browser/oauth/complete')
          .set(headers)
          .send({ state, credential: code })
          .expect(200);
        const confirmed = await http()
          .post('/v1/auth/browser/oauth/confirm')
          .set(headers)
          .send({ state, password: PASSWORD })
          .expect(200);
        const token = confirmed.body.result.session.accessToken as string;
        const id = decodeJwt(token).sub as string;

        await importPending();

        expect((await publicAvatar(id, token)).source).toBe('PROVIDER');
      });

      it('đã có ảnh nhà cung cấp thì liên kết thêm không thay ảnh đó', async () => {
        const me = await signUpWithPhoto(photoAt());
        await importPending();
        const first = (await publicAvatar(me.id, me.token)).mediaId;
        const imports = subject.media.imports.length;
        const code = `gh-second-photo-${randomUUID()}`;
        subject.social.githubCodes.set(code, profile({ email: email(), avatarUrl: photoAt() }));
        await prisma.externalIdentity.deleteMany({ where: { principalId: me.id } });
        await http()
          .post('/v1/me/identities/GITHUB')
          .set(bearer(me.token))
          .send({ credential: code })
          .expect(200);

        await importPending();

        expect(subject.media.imports.length).toBe(imports);
        expect((await publicAvatar(me.id, me.token)).mediaId).toBe(first);
      });

      it('đường dẫn ngoài tên miền ảnh của nhà cung cấp bị bỏ, không tải', async () => {
        const before = subject.media.imports.length;
        const me = await signUpWithPhoto('https://evil.example.test/me.png');
        await importPending();
        expect(subject.media.imports.length).toBe(before);
        expect((await publicAvatar(me.id, me.token)).source).toBe('PRESET');
        expect(
          (await prisma.principal.findUniqueOrThrow({ where: { id: me.id } })).avatarUrl,
        ).toBeNull();
      });

      it('media từ chối ảnh thì dùng ảnh gán sẵn', async () => {
        const path = `/photos/${randomUUID()}.png`;
        subject.social.photos.set(path, { contentType: 'image/png', body: Buffer.from('nope') });
        const me = await signUpWithPhoto(`${subject.social.baseUrl}${path}`);
        subject.media.importStatus = 422;
        try {
          await importPending();
        } finally {
          subject.media.importStatus = 201;
        }
        expect((await publicAvatar(me.id, me.token)).source).toBe('PRESET');
        expect(
          (await prisma.principal.findUniqueOrThrow({ where: { id: me.id } })).avatarUrl,
        ).toBeNull();
      });

      it('nhà cung cấp lỗi tạm thì thử lại, quá số lần thì dùng ảnh gán sẵn', async () => {
        const path = `/photos/${randomUUID()}.png`;
        subject.social.photos.set(path, { status: 503, contentType: 'image/png', body: PNG });
        const me = await signUpWithPhoto(`${subject.social.baseUrl}${path}`);
        await importPending();
        const waiting = await prisma.principal.findUniqueOrThrow({ where: { id: me.id } });
        expect(waiting).toMatchObject({ avatarImportAttempts: 1, providerAvatarMediaId: null });
        expect(waiting.avatarUrl).not.toBeNull();
        for (let attempt = 1; attempt < 5; attempt += 1) await importPending();
        const gaveUp = await prisma.principal.findUniqueOrThrow({ where: { id: me.id } });
        expect(gaveUp).toMatchObject({ avatarUrl: null, providerAvatarMediaId: null });
        expect((await publicAvatar(me.id, me.token)).source).toBe('PRESET');
      });
    });

    it('liệt kê năm nhà cung cấp đang bật', async () => {
      const { body } = await http().get('/v1/auth/providers').expect(200);
      expect(body.result.providers.sort()).toEqual([
        'APPLE',
        'FACEBOOK',
        'GITHUB',
        'GOOGLE',
        'ZALO',
      ]);
    });

    it('Google tạo tài khoản mới với email Gmail đã xác minh', async () => {
      const value = profile({ email: `${randomBytes(8).toString('hex')}@gmail.com` });
      const { body } = await social('GOOGLE', await googleToken(value)).expect(200);
      const me = await http().get('/v1/me').set(bearer(body.result.accessToken)).expect(200);
      expect(me.body.result).toMatchObject({
        email: value.email,
        emailVerified: true,
        hasPassword: false,
      });
    });

    it('không cấp phiên mạng xã hội sau khi tài khoản bị đình chỉ', async () => {
      const value = profile();
      const credential = await googleToken(value);
      const first = await social('GOOGLE', credential).expect(200);
      const principalId = decodeJwt(first.body.result.accessToken).sub as string;
      const administrator = await adminToken();
      const service = subject.app.get(TokenService);
      const start = service.startSession.bind(service);
      let release!: () => void;
      let signal!: () => void;
      const waiting = new Promise<void>((resolve) => {
        signal = resolve;
      });
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const spy = jest.spyOn(service, 'startSession').mockImplementation(async (...args) => {
        signal();
        await gate;
        return start(...args);
      });
      try {
        const attempt = social('GOOGLE', credential).then((result) => result);
        await waiting;
        await http()
          .post(`/v1/admin/principals/${principalId}/suspend`)
          .set(bearer(administrator))
          .expect(204);
        release();
        expect((await attempt).status).toBe(401);
        expect(await prisma.session.count({ where: { principalId, revokedAt: null } })).toBe(0);
      } finally {
        release();
        spy.mockRestore();
      }
    });

    it('đăng nhập lần hai vào đúng tài khoản cũ', async () => {
      const value = profile();
      const first = await social('GOOGLE', await googleToken(value)).expect(200);
      const second = await social('GOOGLE', await googleToken(value)).expect(200);
      expect(decodeJwt(second.body.result.accessToken).sub).toBe(
        decodeJwt(first.body.result.accessToken).sub,
      );
    });

    it('Google từ chối token cấp cho ứng dụng khác', async () => {
      const token = await subject.social.idToken(GOOGLE_ISSUER, 'other-client', profile());
      const { body } = await social('GOOGLE', token).expect(401);
      expect(body.code).toBe('IDENTITY.SOCIAL_CREDENTIAL_INVALID');
    });

    it('Apple đăng nhập được', async () => {
      const token = await subject.social.idToken(APPLE_ISSUER, APPLE_CLIENT, profile());
      await social('APPLE', token).expect(200);
    });

    it('Apple không nhận token của Google', async () => {
      await social('APPLE', await googleToken(profile())).expect(401);
    });

    it('Facebook đăng nhập được khi token thuộc đúng ứng dụng', async () => {
      const value = profile();
      subject.social.facebookTokens.set('fb-good', { ...value, appId: FACEBOOK_APP });
      await social('FACEBOOK', 'fb-good').expect(200);
    });

    it('Facebook từ chối token của ứng dụng khác', async () => {
      subject.social.facebookTokens.set('fb-foreign', { ...profile(), appId: 'another-app' });
      await social('FACEBOOK', 'fb-foreign').expect(401);
    });

    it('Zalo đăng nhập được và không có email', async () => {
      subject.social.zaloTokens.set('zalo-good', profile({ email: undefined }));
      const { body } = await social('ZALO', 'zalo-good').expect(200);
      const me = await http().get('/v1/me').set(bearer(body.result.accessToken)).expect(200);
      expect(me.body.result.email).toBeNull();
    });

    it('Zalo từ chối token không hợp lệ', async () => {
      await social('ZALO', 'zalo-unknown').expect(401);
    });

    it('GitHub đổi code và dùng email chính đã xác minh', async () => {
      const value = profile();
      subject.social.githubCodes.set('gh-good', value);
      const { body } = await social('GITHUB', 'gh-good', {
        redirectUri: 'http://localhost/callback',
      }).expect(200);
      const me = await http().get('/v1/me').set(bearer(body.result.accessToken)).expect(200);
      expect(me.body.result.email).toBe(value.email);
    });

    it('GitHub bỏ qua email chưa xác minh', async () => {
      subject.social.githubCodes.set('gh-unverified', profile({ verified: false }));
      const { body } = await social('GITHUB', 'gh-unverified').expect(200);
      const me = await http().get('/v1/me').set(bearer(body.result.accessToken)).expect(200);
      expect(me.body.result.email).toBeNull();
    });

    it('GitHub từ chối code sai', async () => {
      await social('GITHUB', 'gh-wrong').expect(401);
    });

    it('nhà cung cấp lỗi trả 503, không trả 401', async () => {
      subject.social.facebookTokens.set('fb-down', { ...profile(), appId: FACEBOOK_APP });
      subject.social.failing = true;
      const { body } = await social('FACEBOOK', 'fb-down').expect(503);
      expect(body.code).toBe('IDENTITY.PROVIDER_UNAVAILABLE');
    });

    it('từ chối tên nhà cung cấp không hỗ trợ', async () => {
      await social('MYSPACE', 'token').expect(400);
    });

    it('nhà cung cấp chưa bật trả 404', async () => {
      const disabled = await createTestApp({ ZALO_APP_SECRET: '', GOOGLE_CLIENT_IDS: '' });
      try {
        const { body } = await request(disabled.app.getHttpServer())
          .post('/v1/auth/social/ZALO')
          .send({ credential: 'x' })
          .expect(404);
        expect(body.code).toBe('IDENTITY.PROVIDER_DISABLED');
      } finally {
        await disabled.close();
      }
    });

    it.each(['GOOGLE', 'GITHUB'] as const)(
      '%s chưa liên kết phải xác nhận dù email Netverse đã xác minh',
      async (provider) => {
        const address = await registerVerified();
        const owner = await principalOf(address);
        const value = profile({ email: address });
        const credential = async (key: string, emailAddress: string) => {
          const updated = { ...value, email: emailAddress };
          if (provider === 'GOOGLE') return googleToken(updated);
          subject.social.githubCodes.set(key, updated);
          return key;
        };

        const conflict = await social(provider, await credential('first', address)).expect(409);
        expect(conflict.body.code).toBe('IDENTITY.EMAIL_LINK_REQUIRED');
        expect(
          await prisma.externalIdentity.count({ where: { principalId: owner.id, provider } }),
        ).toBe(0);

        const current = await login(address);
        await http()
          .post(`/v1/me/identities/${provider}`)
          .set(bearer(current.accessToken))
          .send({ credential: await credential('link', address) })
          .expect(200);

        const returning = await social(provider, await credential('return', email())).expect(200);
        expect(decodeJwt(returning.body.result.accessToken).sub).toBe(owner.id);
      },
    );

    it('GitHub trên web xác nhận mật khẩu rồi cấp phiên browser cho tài khoản cũ', async () => {
      const address = await registerVerified();
      subject.social.githubCodes.set('browser-password-code', profile({ email: address }));
      const headers = {
        origin: 'https://game.example.test',
        'x-netverse-request': '1',
        'x-netverse-browser': randomBytes(32).toString('base64url'),
      };
      const start = await http()
        .post('/v1/auth/browser/oauth/start/GITHUB')
        .set(headers)
        .send({})
        .expect(200);
      const authorization = new URL(start.body.result.url);
      const state = authorization.searchParams.get('state');
      expect(authorization.searchParams.get('code_challenge_method')).toBe('S256');
      const finish = {
        state,
        credential: 'browser-password-code',
      };
      const pending = await http()
        .post('/v1/auth/browser/oauth/complete')
        .set(headers)
        .send(finish)
        .expect(200);
      expect(pending.body.result).toEqual({ status: 'confirmation-required' });
      expect(pending.headers['set-cookie']).toBeUndefined();
      await http().post('/v1/auth/browser/oauth/complete').set(headers).send(finish).expect(401);

      const success = await http()
        .post('/v1/auth/browser/oauth/confirm')
        .set(headers)
        .send({ state, password: PASSWORD })
        .expect(200);
      expect(success.body.result.status).toBe('signed-in');
      expect(decodeJwt(success.body.result.session.accessToken).sub).toBe(
        (await principalOf(address)).id,
      );
      expect(success.headers['set-cookie']?.[0]).toMatch(/HttpOnly/i);
    });

    it('liên kết GitHub từ tab cũ bị từ chối khi cookie đã sang tài khoản khác', async () => {
      const first = await registerVerified();
      const second = await registerVerified();
      const headers = {
        origin: 'https://game.example.test',
        'x-netverse-request': '1',
        'x-netverse-browser': randomBytes(32).toString('base64url'),
      };
      const signIn = async (address: string) => {
        const response = await http()
          .post('/v1/auth/browser/login')
          .set(headers)
          .send({ email: address, password: PASSWORD })
          .expect(200);
        const cookie =
          (response.headers['set-cookie'] as string[] | undefined)?.[0]?.split(';')[0] ?? '';
        const boot = await http()
          .post('/v1/auth/browser/csrf')
          .set(headers)
          .set('Cookie', cookie)
          .expect(200);
        return {
          accessToken: response.body.result.accessToken as string,
          cookie,
          csrf: boot.body.result.csrfToken as string,
        };
      };
      const staleTab = await signIn(first);
      const current = await signIn(second);
      const startLink = (accessToken: string) =>
        http()
          .post('/v1/auth/browser/oauth/link/GITHUB')
          .set(headers)
          .set(bearer(accessToken))
          .set('Cookie', current.cookie)
          .set('x-csrf-token', current.csrf);

      const rejected = await startLink(staleTab.accessToken).expect(401);
      expect(rejected.body.code).toBe('IDENTITY.SESSION_REVOKED');

      const started = await startLink(current.accessToken).expect(200);
      const state = new URL(started.body.result.url).searchParams.get('state');
      subject.social.githubCodes.set('stale-tab-link', profile({ email: email() }));
      const linked = await http()
        .post('/v1/auth/browser/oauth/complete')
        .set(headers)
        .set('Cookie', current.cookie)
        .send({ state, credential: 'stale-tab-link' })
        .expect(200);
      expect(linked.body.result).toEqual({ status: 'linked' });
      const owners = await prisma.externalIdentity.findMany({ where: { provider: 'GITHUB' } });
      const secondId = (await principalOf(second)).id;
      const firstId = (await principalOf(first)).id;
      expect(owners.some((row) => row.principalId === secondId)).toBe(true);
      expect(owners.some((row) => row.principalId === firstId)).toBe(false);
    });

    it.each([true, false])(
      'Google trên web đối chiếu nonce và OTP liên kết (nonce hợp lệ: %s)',
      async (validNonce) => {
        const address = await registerVerified();
        const headers = {
          origin: 'https://game.example.test',
          'x-netverse-request': '1',
          'x-netverse-browser': randomBytes(32).toString('base64url'),
        };
        const start = await http()
          .post('/v1/auth/browser/oauth/start/GOOGLE')
          .set(headers)
          .send({})
          .expect(200);
        const url = new URL(start.body.result.url);
        const state = url.searchParams.get('state');
        const credential = randomBytes(12).toString('hex');
        subject.social.googleCodes.set(credential, {
          profile: profile({ email: address }),
          nonce: validNonce ? (url.searchParams.get('nonce') ?? '') : 'wrong-nonce',
          challenge: url.searchParams.get('code_challenge') ?? '',
        });
        const complete = await http()
          .post('/v1/auth/browser/oauth/complete')
          .set(headers)
          .send({ state, credential })
          .expect(validNonce ? 200 : 401);
        if (!validNonce) return;
        expect(complete.body.result.status).toBe('confirmation-required');
        await http()
          .post('/v1/auth/browser/oauth/confirmation-code')
          .set({ ...headers, 'x-netverse-browser': randomBytes(32).toString('base64url') })
          .send({ state })
          .expect(401);
        await http()
          .post('/v1/auth/browser/oauth/confirmation-code')
          .set(headers)
          .send({ state })
          .expect(202);
        const delivered = subject.otp.latestFor(address);
        expect(delivered?.purpose).toBe('SOCIAL_LINK');
        const successful = await http()
          .post('/v1/auth/browser/oauth/confirm')
          .set(headers)
          .send({ state, code: delivered?.code })
          .expect(200);
        expect(decodeJwt(successful.body.result.session.accessToken).sub).toBe(
          (await principalOf(address)).id,
        );
        await http()
          .post('/v1/auth/browser/oauth/confirm')
          .set(headers)
          .send({ state, code: delivered?.code })
          .expect(401);
      },
    );

    it('API social cũ cho Google đăng nhập và yêu cầu xác minh riêng email bên thứ ba', async () => {
      const address = email();
      const signedIn = await social(
        'GOOGLE',
        await googleToken(profile({ email: address })),
      ).expect(200);
      const account = await http()
        .get('/v1/me')
        .set(bearer(signedIn.body.result.accessToken))
        .expect(200);
      expect(account.body.result).toMatchObject({ email: null, emailVerified: false });
    });

    it('Google trên web cho đăng nhập với email bên thứ ba chưa xác minh tại Netverse', async () => {
      const address = email();
      const headers = {
        origin: 'https://game.example.test',
        'x-netverse-request': '1',
        'x-netverse-browser': randomBytes(32).toString('base64url'),
      };
      const start = await http()
        .post('/v1/auth/browser/oauth/start/GOOGLE')
        .set(headers)
        .send({})
        .expect(200);
      const url = new URL(start.body.result.url);
      const credential = randomBytes(12).toString('hex');
      subject.social.googleCodes.set(credential, {
        profile: profile({ email: address }),
        nonce: url.searchParams.get('nonce') ?? '',
        challenge: url.searchParams.get('code_challenge') ?? '',
      });
      const signedIn = await http()
        .post('/v1/auth/browser/oauth/complete')
        .set(headers)
        .send({ state: url.searchParams.get('state'), credential })
        .expect(200);
      expect(signedIn.body.result.status).toBe('signed-in');
      const auth = bearer(signedIn.body.result.session.accessToken);
      const account = await http().get('/v1/me').set(auth).expect(200);
      expect(account.body.result).toMatchObject({ email: null, emailVerified: false });
      await http().post('/v1/me/password/setup-code').set(auth).expect(403);
    });

    it('tài khoản GitHub thiếu email xác minh địa chỉ rồi đặt mật khẩu qua Tài khoản', async () => {
      const value = profile({ email: undefined });
      subject.social.githubCodes.set('gh-account-setup', value);
      const response = await social('GITHUB', 'gh-account-setup').expect(200);
      const original = response.body.result.accessToken as string;
      const ownerId = decodeJwt(original).sub;
      await http().post('/v1/me/password/setup-code').set(bearer(original)).expect(403);
      const address = email();
      await http().post('/v1/me/email').set(bearer(original)).send({ email: address }).expect(202);
      const verify = subject.otp.latestFor(address);
      expect(verify?.purpose).toBe('EMAIL_CHANGE');
      await http().post('/v1/me/email').set(bearer(original)).send({ email: email() }).expect(429);

      await http()
        .post('/v1/me/email/verify')
        .set(bearer(original))
        .send({ email: email(), code: verify?.code })
        .expect(400);
      await http()
        .post('/v1/me/email/verify')
        .set(bearer(original))
        .send({ email: address, code: verify?.code })
        .expect(200);
      await http().post('/v1/me/password/setup-code').set(bearer(original)).expect(202);
      const setup = subject.otp.latestFor(address);
      expect(setup?.purpose).toBe('PASSWORD_SETUP');
      await http()
        .post('/v1/me/password/setup')
        .set(bearer(original))
        .send({ code: setup?.code, newPassword: 'new-test-password' })
        .expect(200);
      await http().get('/v1/me').set(bearer(original)).expect(401);
      expect(
        decodeJwt((await login(address, undefined, 'new-test-password')).accessToken).sub,
      ).toBe(ownerId);
      const viaGithub = await social('GITHUB', 'gh-account-setup').expect(200);
      expect(decodeJwt(viaGithub.body.result.accessToken).sub).toBe(ownerId);
    });

    it('gỡ đồng thời hai phương thức chỉ cho gỡ một nếu tài khoản chưa có mật khẩu', async () => {
      const value = profile({ email: undefined });
      subject.social.githubCodes.set('unlink-race-new', value);
      const result = await social('GITHUB', 'unlink-race-new').expect(200);
      const auth = bearer(result.body.result.accessToken);
      await http()
        .post('/v1/me/identities/GOOGLE')
        .set(auth)
        .send({ credential: await googleToken(value) })
        .expect(200);
      const outcomes = await Promise.all(
        ['GOOGLE', 'GITHUB'].map((provider) =>
          http().delete(`/v1/me/identities/${provider}`).set(auth),
        ),
      );
      expect(outcomes.map((item) => item.status).sort()).toEqual([204, 409]);
    });

    it('không chiếm tài khoản chưa xác minh cùng email', async () => {
      const address = email();
      await register(address);
      const { body } = await social(
        'GOOGLE',
        await googleToken(profile({ email: address })),
      ).expect(409);
      expect(body.code).toBe('IDENTITY.EMAIL_LINK_REQUIRED');
    });

    it('email chưa xác minh từ nhà cung cấp không được nối vào tài khoản có sẵn', async () => {
      const address = await registerVerified();
      const { body } = await social(
        'GOOGLE',
        await googleToken(profile({ email: address, verified: false })),
      ).expect(200);
      expect(decodeJwt(body.result.accessToken).sub).not.toBe((await principalOf(address)).id);
    });

    it('một tài khoản liên kết được hai nhà cung cấp và đăng nhập bằng cả hai', async () => {
      const tokens = await login(await registerVerified());
      const value = profile({ email: undefined });
      subject.social.githubCodes.set('gh-link', value);
      await http()
        .post('/v1/me/identities/GOOGLE')
        .set(bearer(tokens.accessToken))
        .send({ credential: await googleToken(value) })
        .expect(200);
      await http()
        .post('/v1/me/identities/GITHUB')
        .set(bearer(tokens.accessToken))
        .send({ credential: 'gh-link' })
        .expect(200);
      const { body } = await http()
        .get('/v1/me/identities')
        .set(bearer(tokens.accessToken))
        .expect(200);
      expect(
        body.result.identities.map((item: { provider: string }) => item.provider).sort(),
      ).toEqual(['GITHUB', 'GOOGLE']);
      const viaGithub = await social('GITHUB', 'gh-link').expect(200);
      expect(decodeJwt(viaGithub.body.result.accessToken).sub).toBe(
        decodeJwt(tokens.accessToken).sub,
      );
    });

    it('không liên kết được tài khoản mạng xã hội đã thuộc người khác', async () => {
      const value = profile();
      await social('GOOGLE', await googleToken(value)).expect(200);
      const tokens = await login(await registerVerified());
      const { body } = await http()
        .post('/v1/me/identities/GOOGLE')
        .set(bearer(tokens.accessToken))
        .send({ credential: await googleToken(value) })
        .expect(409);
      expect(body.code).toBe('IDENTITY.IDENTITY_ALREADY_LINKED');
    });

    it('không gỡ được phương thức đăng nhập cuối cùng', async () => {
      const { body: login } = await social('GOOGLE', await googleToken(profile())).expect(200);
      const { body } = await http()
        .delete('/v1/me/identities/GOOGLE')
        .set(bearer(login.result.accessToken))
        .expect(409);
      expect(body.code).toBe('IDENTITY.LAST_SIGN_IN_METHOD');
    });

    it('gỡ được khi còn mật khẩu', async () => {
      const tokens = await login(await registerVerified());
      await http()
        .post('/v1/me/identities/GOOGLE')
        .set(bearer(tokens.accessToken))
        .send({ credential: await googleToken(profile({ email: undefined })) })
        .expect(200);
      await http().delete('/v1/me/identities/GOOGLE').set(bearer(tokens.accessToken)).expect(204);
    });
  });

  describe('giới hạn tần suất đăng nhập', () => {
    it('giới hạn riêng các route xác thực, không ảnh hưởng route khác', async () => {
      const limited = await createTestApp({ AUTH_RATE_LIMIT_MAX: '2' });
      const server = () => request(limited.app.getHttpServer());
      try {
        const attempt = () =>
          server()
            .post('/v1/auth/login')
            .send({ email: 'nobody@identity.test', password: 'whatever-password' });
        await attempt().expect(401);
        await attempt().expect(401);
        const blocked = await attempt().expect(429);
        expect(blocked.body.code).toBe('COMMON.RATE_LIMITED');
        await server().get('/v1/auth/providers').expect(200);
        await server().get('/v1/auth/providers').expect(200);
        await server().get('/v1/auth/providers').expect(200);
      } finally {
        await limited.close();
      }
    });
  });

  describe('tên hiển thị', () => {
    it('sửa hồ sơ với tên hiển thị trống hoặc chỉ khoảng trắng bị từ chối', async () => {
      const token = (await login(await registerVerified())).accessToken;
      for (const displayName of ['', '   ']) {
        await http().patch('/v1/me').set(bearer(token)).send({ displayName }).expect(400);
      }
    });

    it('tên hiển thị được bỏ khoảng trắng hai đầu khi lưu', async () => {
      const token = (await login(await registerVerified())).accessToken;
      const { body } = await http()
        .patch('/v1/me')
        .set(bearer(token))
        .send({ displayName: '  Gia Bảo  ' })
        .expect(200);
      expect(body.result.displayName).toBe('Gia Bảo');
    });
  });

  describe('username', () => {
    const DAY_MS = 86_400_000;
    const name = () => `u${randomUUID().replaceAll('-', '').slice(0, 12)}`;

    async function signedIn(): Promise<{ address: string; token: string }> {
      const address = await registerVerified();
      return { address, token: (await login(address)).accessToken };
    }

    const choose = (token: string, username: string) =>
      http().put('/v1/me/username').set(bearer(token)).send({ username });

    const rewindChange = (address: string, days: number) =>
      prisma.principal.update({
        where: { email: address },
        data: { usernameChangedAt: new Date(Date.now() - days * DAY_MS) },
      });

    const rewindHold = (username: string, days: number) =>
      prisma.usernameHold.update({
        where: { username },
        data: { releasesAt: new Date(Date.now() - days * DAY_MS) },
      });

    it('tài khoản mới chưa có username', async () => {
      const { token } = await signedIn();
      const { body } = await http().get('/v1/me').set(bearer(token)).expect(200);
      expect(body.result.username).toBeNull();
      expect(body.result.usernameChangeableAt).toBeNull();
    });

    it('chọn username hợp lệ thì lưu chữ thường và /v1/me trả username', async () => {
      const { token } = await signedIn();
      const wanted = name();
      const { body } = await choose(token, `  ${wanted.toUpperCase()} `).expect(200);
      expect(body.result.username).toBe(wanted);
      const me = await http().get('/v1/me').set(bearer(token)).expect(200);
      expect(me.body.result.username).toBe(wanted);
    });

    it.each([
      ['sai định dạng', 'ab', 400, 'IDENTITY.USERNAME_INVALID'],
      ['có dấu', 'bảo', 400, 'IDENTITY.USERNAME_INVALID'],
      ['trong danh sách cấm', 'Admin', 400, 'IDENTITY.USERNAME_RESERVED'],
    ])('từ chối tên %s', async (_case, username, status, code) => {
      const { token } = await signedIn();
      const { body } = await choose(token, username).expect(status);
      expect(body.code).toBe(code);
    });

    it('từ chối tên đã có người dùng, kể cả khác hoa thường', async () => {
      const first = await signedIn();
      const second = await signedIn();
      const wanted = name();
      await choose(first.token, wanted).expect(200);
      const { body } = await choose(second.token, wanted.toUpperCase()).expect(409);
      expect(body.code).toBe('IDENTITY.USERNAME_TAKEN');
    });

    it('cho đổi một lần sau lần chọn đầu, lần đổi kế tiếp phải chờ đủ số ngày', async () => {
      const { address, token } = await signedIn();
      await choose(token, name()).expect(200);
      const changed = await choose(token, name()).expect(200);
      expect(changed.body.result.usernameChangeableAt).not.toBeNull();
      const tooSoon = await choose(token, name()).expect(409);
      expect(tooSoon.body.code).toBe('IDENTITY.USERNAME_CHANGE_TOO_SOON');
      await rewindChange(address, 31);
      await choose(token, name()).expect(200);
    });

    it('tên cũ được giữ, người khác không lấy được tới khi hết hạn giữ', async () => {
      const owner = await signedIn();
      const other = await signedIn();
      const old = name();
      await choose(owner.token, old).expect(200);
      await choose(owner.token, name()).expect(200);
      const held = await choose(other.token, old).expect(409);
      expect(held.body.code).toBe('IDENTITY.USERNAME_HELD');
      const check = await http()
        .get(`/v1/usernames/${old}/availability`)
        .set(bearer(other.token))
        .expect(200);
      expect(check.body.result).toEqual({ username: old, available: false, reason: 'held' });
      await rewindHold(old, 1);
      await choose(other.token, old).expect(200);
    });

    it('kiểm tên còn trống trả lý do cho từng trường hợp', async () => {
      const first = await signedIn();
      const second = await signedIn();
      const taken = name();
      await choose(first.token, taken).expect(200);
      const ask = async (username: string) =>
        (
          await http()
            .get(`/v1/usernames/${encodeURIComponent(username)}/availability`)
            .set(bearer(second.token))
            .expect(200)
        ).body.result;
      expect(await ask(taken)).toMatchObject({ available: false, reason: 'taken' });
      expect(await ask('x')).toMatchObject({ available: false, reason: 'invalid' });
      expect(await ask('netverse')).toMatchObject({ available: false, reason: 'reserved' });
      expect(await ask(name())).toMatchObject({ available: true, reason: null });
      expect((await http().get(`/v1/usernames/${taken}/availability`)).status).toBe(401);
    });

    it('chưa đăng nhập không đặt được username', async () => {
      await http().put('/v1/me/username').send({ username: name() }).expect(401);
    });
  });

  describe('hồ sơ công khai', () => {
    const name = () => `p${randomUUID().replaceAll('-', '').slice(0, 12)}`;

    async function player(): Promise<{ address: string; id: string; username: string }> {
      const address = await registerVerified();
      const token = (await login(address)).accessToken;
      const username = name();
      await http().put('/v1/me/username').set(bearer(token)).send({ username }).expect(200);
      await http()
        .patch('/v1/me')
        .set(bearer(token))
        .send({ displayName: 'Người chơi công khai' })
        .expect(200);
      return { address, id: (await principalOf(address)).id, username };
    }

    async function viewer(): Promise<string> {
      return (await login(await registerVerified())).accessToken;
    }

    it('người đã đăng nhập xem hồ sơ theo id hoặc username và chỉ nhận trường công khai', async () => {
      const target = await player();
      const token = await viewer();
      const expected = {
        id: target.id,
        username: target.username,
        displayName: 'Người chơi công khai',
        avatar: { source: 'PRESET', mediaId: avatarPresetMediaId(assignedAvatarPreset(target.id)) },
        joinedOn: (await principalOf(target.address)).createdAt.toISOString().slice(0, 10),
      };
      const byId = await http().get(`/v1/players/${target.id}`).set(bearer(token)).expect(200);
      expect(byId.body.result).toEqual(expected);
      const byName = await http()
        .get(`/v1/players/${target.username.toUpperCase()}`)
        .set(bearer(token))
        .expect(200);
      expect(byName.body.result).toEqual(expected);
      expect(JSON.stringify(byId.body)).not.toContain(target.address);
    });

    it('khách chưa đăng nhập không nhận được hồ sơ', async () => {
      const target = await player();
      const { body } = await http().get(`/v1/players/${target.id}`).expect(401);
      expect(body.code).toBe('COMMON.UNAUTHENTICATED');
      expect(body.result).toBeUndefined();
      expect(JSON.stringify(body)).not.toContain(target.username);
    });

    it('tài khoản bị quản trị khoá chỉ báo bị khoá, khác với id không tồn tại', async () => {
      const target = await player();
      await http()
        .post(`/v1/admin/principals/${target.id}/suspend`)
        .set(bearer(await adminToken()))
        .expect(204);
      const token = await viewer();
      for (const key of [target.id, target.username]) {
        const { body } = await http().get(`/v1/players/${key}`).set(bearer(token)).expect(403);
        expect(body.code).toBe('IDENTITY.PLAYER_LOCKED');
        expect(body.result).toBeUndefined();
        expect(JSON.stringify(body)).not.toContain('Người chơi công khai');
        if (key === target.id) expect(JSON.stringify(body)).not.toContain(target.username);
      }
      for (const key of [randomUUID(), name(), 'guest-ab12cd34']) {
        const { body } = await http().get(`/v1/players/${key}`).set(bearer(token)).expect(404);
        expect(body.code).toBe('IDENTITY.PLAYER_NOT_FOUND');
      }
    });

    it('khoá đăng nhập tạm vì sai mật khẩu không bị lộ qua hồ sơ công khai', async () => {
      const target = await player();
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await http()
          .post('/v1/auth/login')
          .send({ email: target.address, password: 'wrong-password' })
          .expect(401);
      }
      expect((await principalOf(target.address)).lockedUntil).not.toBeNull();
      const { body } = await http()
        .get(`/v1/players/${target.id}`)
        .set(bearer(await viewer()))
        .expect(200);
      expect(Object.keys(body.result).sort()).toEqual([
        'avatar',
        'displayName',
        'id',
        'joinedOn',
        'username',
      ]);
    });
  });

  describe('ảnh đại diện', () => {
    async function account(): Promise<{ id: string; token: string }> {
      const address = await registerVerified();
      const token = (await login(address)).accessToken;
      return { id: (await principalOf(address)).id, token };
    }

    function uploaded(ownerId: string, change: Record<string, unknown> = {}) {
      const id = randomUUID();
      subject.media.objects.set(id, {
        id,
        status: 'ACTIVE',
        purpose: 'AVATAR',
        mediaClass: 'USER_CONTENT',
        ownerType: 'account',
        ownerId,
        visibility: 'PUBLIC',
        ...change,
      });
      return id;
    }

    const choose = (token: string, body: object) =>
      http().put('/v1/me/avatar').set(bearer(token)).send(body);

    const avatarOf = async (id: string, token: string) =>
      (await http().get(`/v1/players/${id}`).set(bearer(token)).expect(200)).body.result.avatar;

    it('liệt kê 24 ảnh vẽ sẵn kèm mã media cố định', async () => {
      const me = await account();
      const { body } = await http().get('/v1/me/avatar/presets').set(bearer(me.token)).expect(200);
      expect(body.result.presets).toHaveLength(24);
      expect(body.result.presets[6]).toEqual({
        id: 'preset-07',
        mediaId: avatarPresetMediaId('preset-07'),
      });
    });

    it('chọn ảnh vẽ sẵn thì hồ sơ của mình và hồ sơ công khai cùng đổi', async () => {
      const me = await account();
      const other = await account();
      const { body } = await choose(me.token, { source: 'PRESET', presetId: 'preset-07' }).expect(
        200,
      );
      const expected = { source: 'PRESET', mediaId: avatarPresetMediaId('preset-07') };
      expect(body.result.avatar).toEqual(expected);
      expect(await avatarOf(me.id, other.token)).toEqual(expected);
    });

    it('dùng ảnh tự tải lên đã xử lý xong, hỏi media bằng token của chính tài khoản', async () => {
      const me = await account();
      const mediaId = uploaded(me.id);
      const { body } = await choose(me.token, { source: 'UPLOAD', mediaId }).expect(200);
      expect(body.result.avatar).toEqual({ source: 'UPLOAD', mediaId });
      expect(subject.media.callers.at(-1)?.subject).toBe(me.id);
    });

    const mediaDeleted = (mediaId: string, ownerId: string) =>
      subject.app.get(MediaEventIntakeService).handle(
        Buffer.from(
          JSON.stringify({
            id: randomUUID(),
            type: 'media.deleted',
            source: 'media',
            occurredAt: new Date().toISOString(),
            version: 1,
            data: {
              mediaId,
              tenantId: null,
              mediaClass: 'USER_CONTENT',
              status: 'DELETED',
              lifecycle: 'PERMANENT',
              moderationStatus: 'NOT_REQUIRED',
              ownerType: 'account',
              ownerId,
              contentType: 'image/webp',
              createdBy: ownerId,
            },
          }),
        ),
      );

    it('xoá ảnh tự tải đang dùng thì quay về ảnh gán sẵn, xoá ảnh khác thì giữ nguyên', async () => {
      const me = await account();
      const other = await account();
      const mediaId = uploaded(me.id);
      await choose(me.token, { source: 'UPLOAD', mediaId }).expect(200);

      await mediaDeleted(uploaded(me.id), me.id);
      expect(await avatarOf(me.id, other.token)).toEqual({ source: 'UPLOAD', mediaId });

      await mediaDeleted(mediaId, me.id);
      const avatar = await avatarOf(me.id, other.token);
      expect(avatar.source).toBe('PRESET');
      expect(avatar.mediaId).not.toBe(mediaId);
      const mine = await http().get('/v1/me').set(bearer(me.token)).expect(200);
      expect(mine.body.result.avatar.mediaId).not.toBe(mediaId);
    });

    it('xoá ảnh tự tải khi có ảnh nhà cung cấp thì quay về ảnh nhà cung cấp; xoá tiếp ảnh đó thì về ảnh gán sẵn', async () => {
      const me = await account();
      const other = await account();
      const provider = uploaded(me.id);
      await prisma.principal.update({
        where: { id: me.id },
        data: { providerAvatarMediaId: provider },
      });
      const mediaId = uploaded(me.id);
      await choose(me.token, { source: 'UPLOAD', mediaId }).expect(200);

      await mediaDeleted(mediaId, me.id);
      expect(await avatarOf(me.id, other.token)).toEqual({ source: 'PROVIDER', mediaId: provider });

      await mediaDeleted(provider, me.id);
      expect((await avatarOf(me.id, other.token)).source).toBe('PRESET');
    });

    it('đặt ảnh bằng media của người khác hay media không phải ảnh đại diện bị từ chối', async () => {
      const me = await account();
      const other = await account();
      for (const mediaId of [
        uploaded(other.id),
        uploaded(me.id, { purpose: null }),
        uploaded(me.id, { status: 'PENDING' }),
        randomUUID(),
      ]) {
        const { body } = await choose(me.token, { source: 'UPLOAD', mediaId }).expect(422);
        expect(body.code).toBe('IDENTITY.AVATAR_MEDIA_REJECTED');
      }
      expect((await avatarOf(me.id, other.token)).source).toBe('PRESET');
    });

    it('media không phản hồi thì báo tạm thời không đặt được', async () => {
      const me = await account();
      subject.media.failing = true;
      try {
        const { body } = await choose(me.token, {
          source: 'UPLOAD',
          mediaId: uploaded(me.id),
        }).expect(503);
        expect(body.code).toBe('IDENTITY.MEDIA_UNAVAILABLE');
      } finally {
        subject.media.failing = false;
      }
    });

    it('ảnh nhà cung cấp thắng ảnh gán sẵn, ảnh tự chọn thắng ảnh nhà cung cấp', async () => {
      const me = await account();
      const provider = randomUUID();
      await prisma.principal.update({
        where: { id: me.id },
        data: { providerAvatarMediaId: provider },
      });
      expect(await avatarOf(me.id, me.token)).toEqual({ source: 'PROVIDER', mediaId: provider });
      await choose(me.token, { source: 'PRESET', presetId: 'preset-02' }).expect(200);
      expect((await avatarOf(me.id, me.token)).source).toBe('PRESET');
      const back = await choose(me.token, { source: 'PROVIDER' }).expect(200);
      expect(back.body.result.avatar).toEqual({ source: 'PROVIDER', mediaId: provider });
      expect(back.body.result.providerAvatarMediaId).toBe(provider);
    });

    it('chưa có ảnh nhà cung cấp thì không chọn được nguồn đó', async () => {
      const me = await account();
      const { body } = await choose(me.token, { source: 'PROVIDER' }).expect(422);
      expect(body.code).toBe('IDENTITY.PROVIDER_AVATAR_MISSING');
    });

    it('mã ảnh vẽ sẵn lạ, thiếu mã media, hay gửi đường dẫn ảnh đều bị từ chối', async () => {
      const me = await account();
      await choose(me.token, { source: 'PRESET', presetId: 'preset-99' }).expect(400);
      await choose(me.token, { source: 'UPLOAD' }).expect(400);
      await http()
        .patch('/v1/me')
        .set(bearer(me.token))
        .send({ avatarUrl: 'https://cdn.example.test/me.png' })
        .expect(400);
    });
  });

  describe('khởi tạo', () => {
    it('tạo quản trị nền tảng đúng một lần qua nhiều lần khởi động', async () => {
      expect(await prisma.principal.count({ where: { email: BOOTSTRAP_ADMIN.email } })).toBe(1);
      expect(decodeJwt(await adminToken()).roles).toEqual(['platform_admin']);
    });
  });
});
