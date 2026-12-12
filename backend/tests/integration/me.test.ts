import request from 'supertest';
import { Container } from '../../src/container';
import {
  createTestContainer,
  LoadedFixtures,
  loadFixturesFromMongo,
  login,
  resetState,
} from '../helpers/test-helpers';

describe('GET /api/users/me', () => {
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

  it('returns the authenticated caller without exposing secrets', async () => {
    const alice = fixtures.users.alice;
    const session = await login(container.app, alice.email, alice.password);
    const response = await request(container.app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${session.accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: alice.id,
      email: alice.email,
      role: 'USER',
    });
    expect(JSON.stringify(response.body)).not.toMatch(/password/i);
  });
});
