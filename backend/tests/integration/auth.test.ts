import request from 'supertest';
import { Container } from '../../src/container';
import { TokenService } from '../../src/infrastructure/security/token.service';
import { sha256Hex } from '../../src/common/utils/hash';
import {
  bearer,
  createTestContainer,
  extractRefreshCookie,
  loadFixturesFromMongo,
  LoadedFixtures,
  login,
  resetState,
  validRegistration,
} from '../helpers/test-helpers';

describe('Authentication API (PostgreSQL + Redis integration)', () => {
  let container: Container;
  let fixtures: LoadedFixtures;

  beforeAll(async () => {
    container = await createTestContainer();
  });
  afterAll(async () => {
    await container.shutdown();
  });
  beforeEach(async () => {
    await resetState(container);
    fixtures = await loadFixturesFromMongo(container);
  });

  describe('POST /api/auth/register', () => {
    it('registers a user with USER role and never exposes the password', async () => {
      const res = await request(container.app).post('/api/auth/register').send(validRegistration);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        firstName: 'Carol',
        lastName: 'Clark',
        email: 'carol@example.test',
        role: 'USER',
        isActive: true,
      });
      expect(res.body.data.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(JSON.stringify(res.body)).not.toMatch(/password/i);

      const stored = await container.prisma.user.findUniqueOrThrow({
        where: { email: 'carol@example.test' },
      });
      expect(stored.password).not.toBe(validRegistration.password);
      expect(stored.password.startsWith('$2')).toBe(true);
    });

    it('normalises e-mail case and rejects a duplicate e-mail with 409', async () => {
      await request(container.app).post('/api/auth/register').send(validRegistration).expect(201);
      const res = await request(container.app)
        .post('/api/auth/register')
        .send({ ...validRegistration, email: 'CAROL@Example.Test' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('does not allow privilege escalation through the request body', async () => {
      const res = await request(container.app)
        .post('/api/auth/register')
        .send({ ...validRegistration, role: 'ADMIN', isActive: false });

      expect(res.status).toBe(201);
      expect(res.body.data.role).toBe('USER');
      expect(res.body.data.isActive).toBe(true);
    });

    it.each([
      ['invalid e-mail', { email: 'not-an-email' }],
      ['short password', { password: 'Ab1!' }],
      ['password without digit', { password: 'NoDigitsHere!!' }],
      ['missing first name', { firstName: '' }],
    ])('rejects %s with 400 and field details', async (_name, override) => {
      const res = await request(container.app)
        .post('/api/auth/register')
        .send({ ...validRegistration, ...override });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details.length).toBeGreaterThan(0);
    });
  });

  describe('POST /api/auth/login', () => {
    it('returns an access token, user data and an HTTP-only refresh cookie', async () => {
      const { alice } = fixtures.users;
      const res = await request(container.app)
        .post('/api/auth/login')
        .send({ email: alice.email, password: alice.password });

      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toEqual(expect.any(String));
      expect(res.body.data.user).toMatchObject({ id: alice.id, email: alice.email, role: 'USER' });
      expect(res.body.data.refreshToken).toEqual(expect.any(String));

      const cookie = ([] as string[]).concat(res.headers['set-cookie'])[0];
      expect(cookie).toMatch(/^refreshToken=/);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
      expect(cookie).toMatch(/Path=\/api\/auth/);
    });

    it('stores only a SHA-256 hash of the refresh token in PostgreSQL and a session in Redis', async () => {
      const { alice } = fixtures.users;
      const session = await login(container.app, alice.email, alice.password);
      const rawRefresh = session.refreshCookie.replace('refreshToken=', '');

      const rows = await container.prisma.refreshToken.findMany({ where: { userId: alice.id } });
      expect(rows).toHaveLength(1);
      expect(rows[0].tokenHash).toBe(sha256Hex(rawRefresh));
      expect(rows[0].tokenHash).not.toBe(rawRefresh);
      expect(rows[0].revokedAt).toBeNull();
      expect(await container.redisClient.exists(`auth:session:${rows[0].sessionId}`)).toBe(1);
    });

    it('rejects a wrong password and an unknown e-mail with the same 401 response', async () => {
      const wrongPassword = await request(container.app)
        .post('/api/auth/login')
        .send({ email: fixtures.users.alice.email, password: 'WrongPassw0rd!' });
      const unknownUser = await request(container.app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.test', password: 'WrongPassw0rd!' });

      expect(wrongPassword.status).toBe(401);
      expect(unknownUser.status).toBe(401);
      expect(wrongPassword.body.error).toEqual(unknownUser.body.error);
      expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('rejects deactivated accounts with 403', async () => {
      const { disabled } = fixtures.users;
      const res = await request(container.app)
        .post('/api/auth/login')
        .send({ email: disabled.email, password: disabled.password });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_DISABLED');
    });

    it('supports multiple concurrent sessions per user', async () => {
      const { alice } = fixtures.users;
      const first = await login(container.app, alice.email, alice.password);
      const second = await login(container.app, alice.email, alice.password);

      expect(first.refreshCookie).not.toBe(second.refreshCookie);
      await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', first.refreshCookie)
        .expect(200);
      await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', second.refreshCookie)
        .expect(200);
    });
  });

  describe('access-token protection', () => {
    it('rejects requests without a token (401)', async () => {
      const res = await request(container.app).get('/api/users/me');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects malformed and wrongly-signed tokens (401)', async () => {
      const malformed = await request(container.app)
        .get('/api/users/me')
        .set(...bearer('garbage'));
      expect(malformed.status).toBe(401);
      expect(malformed.body.error.code).toBe('INVALID_TOKEN');

      const foreign = new TokenService({
        accessSecret: 'x'.repeat(40),
        refreshSecret: 'y'.repeat(40),
        accessTtlSeconds: 60,
        refreshTtlSeconds: 60,
        issuer: 'event-ticket-booking-api',
        audience: 'event-ticket-booking-clients',
      }).signAccessToken({ sub: fixtures.users.alice.id, role: 'ADMIN', sid: 'abc' });
      const forged = await request(container.app)
        .get('/api/users/me')
        .set(...bearer(foreign));
      expect(forged.status).toBe(401);
    });

    it('rejects an expired access token with TOKEN_EXPIRED', async () => {
      const expiredIssuer = new TokenService({
        accessSecret: process.env.JWT_ACCESS_SECRET as string,
        refreshSecret: process.env.JWT_REFRESH_SECRET as string,
        accessTtlSeconds: -30,
        refreshTtlSeconds: 60,
        issuer: 'event-ticket-booking-api',
        audience: 'event-ticket-booking-clients',
      });
      const token = expiredIssuer.signAccessToken({
        sub: fixtures.users.alice.id,
        role: 'USER',
        sid: '00000000-0000-4000-8000-000000000000',
      });
      const res = await request(container.app)
        .get('/api/users/me')
        .set(...bearer(token));

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('TOKEN_EXPIRED');
    });

    it('rejects a token with the wrong audience', async () => {
      const other = new TokenService({
        accessSecret: process.env.JWT_ACCESS_SECRET as string,
        refreshSecret: process.env.JWT_REFRESH_SECRET as string,
        accessTtlSeconds: 60,
        refreshTtlSeconds: 60,
        issuer: 'event-ticket-booking-api',
        audience: 'someone-else',
      }).signAccessToken({ sub: fixtures.users.alice.id, role: 'USER', sid: 'abc' });
      const res = await request(container.app)
        .get('/api/users/me')
        .set(...bearer(other));
      expect(res.status).toBe(401);
    });

    it('does not accept a refresh token as an access token', async () => {
      const { alice } = fixtures.users;
      const session = await login(container.app, alice.email, alice.password);
      const res = await request(container.app)
        .get('/api/users/me')
        .set(...bearer(session.refreshCookie.replace('refreshToken=', '')));
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/auth/refresh (rotation + reuse detection)', () => {
    it('accepts the refresh token in the JSON body', async () => {
      const { alice } = fixtures.users;
      const login = await request(container.app)
        .post('/api/auth/login')
        .send({ email: alice.email, password: alice.password });

      const res = await request(container.app)
        .post('/api/auth/refresh')
        .send({ refreshToken: login.body.data.refreshToken });

      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toEqual(expect.any(String));
      expect(res.body.data.refreshToken).toEqual(expect.any(String));
      expect(res.body.data.refreshToken).not.toBe(login.body.data.refreshToken);
    });

    it('rotates the refresh token: issues new tokens and revokes the previous one', async () => {
      const { alice } = fixtures.users;
      const session = await login(container.app, alice.email, alice.password);

      const res = await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', session.refreshCookie);
      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toEqual(expect.any(String));
      const newCookie = extractRefreshCookie(res);
      expect(newCookie).toBeDefined();
      expect(newCookie).not.toBe(session.refreshCookie);

      const rows = await container.prisma.refreshToken.findMany({
        where: { userId: alice.id },
        orderBy: { createdAt: 'asc' },
      });
      expect(rows).toHaveLength(2);
      expect(rows[0].revokedAt).not.toBeNull();
      expect(rows[1].revokedAt).toBeNull();
      expect(rows[0].sessionId).toBe(rows[1].sessionId);

      const me = await request(container.app)
        .get('/api/users/me')
        .set(...bearer(res.body.data.accessToken));
      expect(me.status).toBe(200);
    });

    it('detects reuse of a rotated token and revokes the whole session', async () => {
      const { alice } = fixtures.users;
      const session = await login(container.app, alice.email, alice.password);
      const rotated = await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', session.refreshCookie)
        .expect(200);
      const newestCookie = extractRefreshCookie(rotated) as string;

      const reuse = await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', session.refreshCookie);
      expect(reuse.status).toBe(401);
      expect(reuse.body.error.code).toBe('TOKEN_REUSE_DETECTED');

      // The legitimate (newest) token of the compromised session is revoked as well.
      const afterwards = await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', newestCookie);
      expect(afterwards.status).toBe(401);
      const rows = await container.prisma.refreshToken.findMany({ where: { userId: alice.id } });
      expect(rows.every((row) => row.revokedAt !== null)).toBe(true);

      // …and the session's still-unexpired access token no longer works.
      const me = await request(container.app)
        .get('/api/users/me')
        .set(...bearer(rotated.body.data.accessToken));
      expect(me.status).toBe(401);
      expect(me.body.error.code).toBe('SESSION_REVOKED');
    });

    it('does not affect other sessions of the same user when one session is compromised', async () => {
      const { alice } = fixtures.users;
      const compromised = await login(container.app, alice.email, alice.password);
      const healthy = await login(container.app, alice.email, alice.password);
      await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', compromised.refreshCookie)
        .expect(200);
      await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', compromised.refreshCookie)
        .expect(401);

      await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', healthy.refreshCookie)
        .expect(200);
    });

    it('rejects missing, malformed and expired refresh tokens', async () => {
      const missing = await request(container.app).post('/api/auth/refresh');
      expect(missing.status).toBe(401);
      expect(missing.body.error.code).toBe('INVALID_REFRESH_TOKEN');

      const malformed = await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', 'refreshToken=junk');
      expect(malformed.status).toBe(401);

      const expiredIssuer = new TokenService({
        accessSecret: process.env.JWT_ACCESS_SECRET as string,
        refreshSecret: process.env.JWT_REFRESH_SECRET as string,
        accessTtlSeconds: 60,
        refreshTtlSeconds: -30,
        issuer: 'event-ticket-booking-api',
        audience: 'event-ticket-booking-clients',
      });
      const { token } = expiredIssuer.signRefreshToken({
        sub: fixtures.users.alice.id,
        sid: '00000000-0000-4000-8000-000000000000',
        jti: '00000000-0000-4000-8000-000000000001',
      });
      const expired = await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', `refreshToken=${token}`);
      expect(expired.status).toBe(401);
      expect(expired.body.error.code).toBe('REFRESH_TOKEN_EXPIRED');
    });

    it('rejects a validly signed refresh token that is unknown to the database', async () => {
      const { token } = container.tokenService.signRefreshToken({
        sub: fixtures.users.alice.id,
        sid: '00000000-0000-4000-8000-000000000000',
        jti: '00000000-0000-4000-8000-000000000002',
      });
      const res = await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', `refreshToken=${token}`);
      expect(res.status).toBe(401);
    });

    it('still works when Redis session state is lost (PostgreSQL is authoritative)', async () => {
      const { alice } = fixtures.users;
      const session = await login(container.app, alice.email, alice.password);
      await container.redisClient.flushdb();
      await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', session.refreshCookie)
        .expect(200);
    });

    it('refuses to refresh for a user that has been deactivated', async () => {
      const { alice } = fixtures.users;
      const session = await login(container.app, alice.email, alice.password);
      await container.prisma.user.update({ where: { id: alice.id }, data: { isActive: false } });
      const res = await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', session.refreshCookie);
      expect(res.status).toBe(403);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('revokes the session, clears the cookie, and invalidates access + refresh tokens', async () => {
      const { alice } = fixtures.users;
      const session = await login(container.app, alice.email, alice.password);

      const res = await request(container.app)
        .post('/api/auth/logout')
        .set('Cookie', session.refreshCookie);
      expect(res.status).toBe(200);
      const cleared = ([] as string[])
        .concat(res.headers['set-cookie'])
        .find((c) => c.startsWith('refreshToken='));
      expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);

      const rows = await container.prisma.refreshToken.findMany({ where: { userId: alice.id } });
      expect(rows.every((row) => row.revokedAt !== null)).toBe(true);
      expect(await container.redisClient.exists(`auth:session:${rows[0].sessionId}`)).toBe(0);

      const refresh = await request(container.app)
        .post('/api/auth/refresh')
        .set('Cookie', session.refreshCookie);
      expect(refresh.status).toBe(401);
      const me = await request(container.app)
        .get('/api/users/me')
        .set(...bearer(session.accessToken));
      expect(me.status).toBe(401);
      expect(me.body.error.code).toBe('SESSION_REVOKED');
    });

    it('only ends the current session', async () => {
      const { alice } = fixtures.users;
      const first = await login(container.app, alice.email, alice.password);
      const second = await login(container.app, alice.email, alice.password);
      await request(container.app)
        .post('/api/auth/logout')
        .set('Cookie', first.refreshCookie)
        .expect(200);

      const me = await request(container.app)
        .get('/api/users/me')
        .set(...bearer(second.accessToken));
      expect(me.status).toBe(200);
    });

    it('is idempotent when no (or an invalid) cookie is supplied', async () => {
      await request(container.app).post('/api/auth/logout').expect(200);
      await request(container.app)
        .post('/api/auth/logout')
        .set('Cookie', 'refreshToken=junk')
        .expect(200);
    });
  });

  describe('rate limiting', () => {
    it('throttles repeated authentication attempts', async () => {
      const limited = await createTestContainer({ AUTH_RATE_LIMIT_MAX: 3 });
      try {
        const statuses: number[] = [];
        for (let i = 0; i < 5; i++) {
          const res = await request(limited.app)
            .post('/api/auth/login')
            .send({ email: 'nobody@example.test', password: 'WrongPassw0rd!' });
          statuses.push(res.status);
        }
        expect(statuses.slice(0, 3)).toEqual([401, 401, 401]);
        expect(statuses.slice(3)).toEqual([429, 429]);
      } finally {
        await limited.shutdown();
      }
    });
  });
});
