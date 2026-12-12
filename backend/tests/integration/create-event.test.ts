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

const newEvent = {
  eventCode: 'NEW-EVT-1',
  name: 'New Event',
  description: 'A brand new event',
  venue: 'Venue X',
  category: 'Music',
  eventDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  ticketPrice: 20.5,
  totalSeats: 100,
};

describe('POST /api/events', () => {
  let container: Container;
  let fixtures: LoadedFixtures;
  let adminToken: string;

  beforeAll(async () => {
    container = await createTestContainer();
  });
  afterAll(async () => {
    await container.shutdown();
  });
  beforeEach(async () => {
    await resetState(container);
    fixtures = await loadFixturesFromMongo(container);
    adminToken = (
      await login(container.app, fixtures.users.admin.email, fixtures.users.admin.password)
    ).accessToken;
  });

  it('lets an ADMIN create an event with initial seat availability', async () => {
    const response = await request(container.app)
      .post('/api/events')
      .set(...bearer(adminToken))
      .send(newEvent);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      eventCode: 'NEW-EVT-1',
      ticketPrice: 20.5,
      totalSeats: 100,
      availableSeats: 100,
    });
  });
});
