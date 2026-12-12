import request from 'supertest';
import { Container } from '../../src/container';
import {
  bearer,
  createTestContainer,
  loadFixturesFromMongo,
  LoadedFixtures,
  login,
  resetState,
} from '../helpers/test-helpers';

describe('Users, health, docs and HTTP hardening', () => {
  let container: Container;
  let fixtures: LoadedFixtures;
  let token: string;

  beforeAll(async () => {
    container = await createTestContainer();
  });
  afterAll(async () => {
    await container.shutdown();
  });
  beforeEach(async () => {
    await resetState(container);
    fixtures = await loadFixturesFromMongo(container);
    token = (await login(container.app, fixtures.users.alice.email, fixtures.users.alice.password))
      .accessToken;
  });

  it('returns and updates the caller profile without exposing secrets', async () => {
    const me = await request(container.app)
      .get('/api/users/me')
      .set(...bearer(token));
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({ email: fixtures.users.alice.email, role: 'USER' });
    expect(JSON.stringify(me.body)).not.toMatch(/password/i);

    const updated = await request(container.app)
      .patch('/api/users/me')
      .set(...bearer(token))
      .send({ firstName: 'Alicia', role: 'ADMIN' });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      firstName: 'Alicia',
      lastName: 'Anderson',
      role: 'USER',
    });

    const empty = await request(container.app)
      .patch('/api/users/me')
      .set(...bearer(token))
      .send({});
    expect(empty.status).toBe(400);
  });

  it('reports 404 when the token belongs to a deleted user', async () => {
    await container.prisma.refreshToken.deleteMany();
    await container.prisma.user.delete({ where: { id: fixtures.users.alice.id } });
    const res = await request(container.app)
      .get('/api/users/me')
      .set(...bearer(token));
    expect(res.status).toBe(404);
  });

  it('exposes a health endpoint reflecting database and Redis state', async () => {
    const res = await request(container.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ status: 'ok', database: true, redis: true });
  });

  it('serves the OpenAPI document and Swagger UI', async () => {
    const json = await request(container.app).get('/api/docs.json');
    expect(json.status).toBe(200);
    expect(json.body.openapi).toBe('3.0.3');
    expect(Object.keys(json.body.paths)).toEqual(
      expect.arrayContaining([
        '/api/auth/login',
        '/api/events/{id}/book',
        '/api/bookings/{id}/cancel',
      ]),
    );
    const ui = await request(container.app).get('/api/docs/');
    expect(ui.status).toBe(200);
    expect(ui.text).toContain('swagger-ui');
  });

  it('returns JSON errors for unknown routes, malformed JSON and oversized bodies', async () => {
    const missing = await request(container.app).get('/api/nope');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ROUTE_NOT_FOUND');

    const badJson = await request(container.app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe('INVALID_JSON');

    const huge = await request(container.app)
      .post('/api/auth/login')
      .send({ email: 'a@b.co', password: 'x'.repeat(200_000) });
    expect(huge.status).toBe(413);
  });

  it('sets security headers and applies the CORS allow-list', async () => {
    const allowed = await request(container.app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
    expect(allowed.headers['x-content-type-options']).toBe('nosniff');
    expect(allowed.headers['x-powered-by']).toBeUndefined();

    const blocked = await request(container.app)
      .get('/api/health')
      .set('Origin', 'https://evil.example');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });
});
