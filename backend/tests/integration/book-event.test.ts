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

describe('POST /api/events/:id/book', () => {
  let container: Container;
  let fixtures: LoadedFixtures;
  let aliceToken: string;

  beforeAll(async () => {
    container = await createTestContainer();
  });
  afterAll(async () => {
    await container.shutdown();
  });
  beforeEach(async () => {
    await resetState(container);
    fixtures = await loadFixturesFromMongo(container);
    aliceToken = (
      await login(container.app, fixtures.users.alice.email, fixtures.users.alice.password)
    ).accessToken;
  });

  it('creates a confirmed booking and decreases event availability', async () => {
    const eventId = fixtures.events.rock.id;
    const response = await request(container.app)
      .post(`/api/events/${eventId}/book`)
      .set(...bearer(aliceToken))
      .send({ tickets: 3 });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      tickets: 3,
      status: 'CONFIRMED',
      totalPrice: 149.97,
    });

    const event = await container.prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(event.availableSeats).toBe(97);
  });
});
