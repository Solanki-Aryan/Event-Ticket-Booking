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

const DAY = 24 * 60 * 60 * 1000;
const newEvent = (overrides: Record<string, unknown> = {}) => ({
  eventCode: 'NEW-EVT-1',
  name: 'New Event',
  description: 'A brand new event',
  venue: 'Venue X',
  category: 'Music',
  eventDate: new Date(Date.now() + 7 * DAY).toISOString(),
  ticketPrice: 20.5,
  totalSeats: 100,
  ...overrides,
});

describe('Event management API (PostgreSQL + Redis integration)', () => {
  let container: Container;
  let fixtures: LoadedFixtures;
  let adminToken: string;
  let userToken: string;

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
    userToken = (
      await login(container.app, fixtures.users.alice.email, fixtures.users.alice.password)
    ).accessToken;
  });

  describe('POST /api/events', () => {
    it('lets an ADMIN create an event; availableSeats starts equal to totalSeats', async () => {
      const res = await request(container.app)
        .post('/api/events')
        .set(...bearer(adminToken))
        .send(newEvent());

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({
        eventCode: 'NEW-EVT-1',
        name: 'New Event',
        ticketPrice: 20.5,
        totalSeats: 100,
        availableSeats: 100,
        imageUrl: null,
        isSoldOut: false,
      });
      const stored = await container.prisma.event.findUniqueOrThrow({
        where: { id: res.body.data.id },
      });
      expect(stored.ticketPrice.toString()).toBe('20.5');
    });

    it('forbids regular users (403) and anonymous callers (401)', async () => {
      const asUser = await request(container.app)
        .post('/api/events')
        .set(...bearer(userToken))
        .send(newEvent());
      expect(asUser.status).toBe(403);
      expect(asUser.body.error.code).toBe('FORBIDDEN');
      await request(container.app).post('/api/events').send(newEvent()).expect(401);
    });

    it('rejects a duplicate event code with 409', async () => {
      const res = await request(container.app)
        .post('/api/events')
        .set(...bearer(adminToken))
        .send(newEvent({ eventCode: 'rock-2027' }));
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_CODE_EXISTS');
    });

    it.each([
      ['past event date', { eventDate: new Date(Date.now() - DAY).toISOString() }],
      ['negative price', { ticketPrice: -1 }],
      ['more than two decimals', { ticketPrice: 10.999 }],
      ['zero seats', { totalSeats: 0 }],
      ['fractional seats', { totalSeats: 10.5 }],
      ['invalid event code', { eventCode: 'a b' }],
      ['invalid image url', { imageUrl: 'javascript:alert(1)' }],
      ['missing name', { name: '' }],
      ['non-date string', { eventDate: 'tomorrow-ish' }],
    ])('rejects %s with 400', async (_label, override) => {
      const res = await request(container.app)
        .post('/api/events')
        .set(...bearer(adminToken))
        .send(newEvent(override));
      expect(res.status).toBe(400);
      expect(['VALIDATION_ERROR', 'EVENT_DATE_IN_PAST']).toContain(res.body.error.code);
    });
  });

  describe('GET /api/events (listing + search)', () => {
    const list = (query = '', token?: string) =>
      request(container.app)
        .get(`/api/events${query}`)
        .set(...bearer(token ?? userToken));

    it('requires authentication', async () => {
      await request(container.app).get('/api/events').expect(401);
      await request(container.app).get('/api/events/search').expect(401);
    });

    it('lists only upcoming events by default, soonest first, with pagination metadata', async () => {
      const res = await list();
      expect(res.status).toBe(200);
      const codes = res.body.data.map((e: { eventCode: string }) => e.eventCode);
      expect(codes).toEqual(['COMEDY-1', 'JAZZ-2027', 'SOLD-OUT', 'ROCK-2027', 'TECH-CONF']);
      expect(codes).not.toContain('PAST-EVT');
      expect(res.body.meta).toEqual({ page: 1, limit: 10, total: 5, totalPages: 1 });
    });

    it('paginates', async () => {
      const page1 = await list('?limit=2&page=1');
      const page3 = await list('?limit=2&page=3');
      expect(page1.body.data).toHaveLength(2);
      expect(page1.body.meta).toEqual({ page: 1, limit: 2, total: 5, totalPages: 3 });
      expect(page3.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual(['TECH-CONF']);
      expect((await list('?limit=500')).status).toBe(400);
      expect((await list('?page=0')).status).toBe(400);
    });

    it('sorts by price and name in both directions', async () => {
      const byPrice = await list('?sortBy=ticketPrice&order=desc');
      expect(byPrice.body.data.map((e: { ticketPrice: number }) => e.ticketPrice)).toEqual([
        199, 80, 49.99, 25, 15.5,
      ]);
      const byName = await list('?sortBy=name&order=asc');
      expect(byName.body.data[0].name).toBe('Jazz in the Park');
      expect((await list('?sortBy=password')).status).toBe(400);
    });

    it('filters by name, venue and category (case-insensitive)', async () => {
      const byName = await request(container.app)
        .get('/api/events/search?name=JAZZ')
        .set(...bearer(userToken));
      expect(byName.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'JAZZ-2027',
      ]);

      const byVenue = await list('?venue=grand arena');
      expect(byVenue.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'COMEDY-1',
        'ROCK-2027',
      ]);

      const byCategory = await list('?category=music');
      expect(byCategory.body.meta.total).toBe(2);
    });

    it('filters by date range and price range, and combines filters', async () => {
      const start = new Date(Date.now() + 8 * DAY).toISOString().slice(0, 10);
      const end = new Date(Date.now() + 35 * DAY).toISOString().slice(0, 10);
      const byDate = await list(`?startDate=${start}&endDate=${end}`);
      expect(byDate.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'JAZZ-2027',
        'SOLD-OUT',
        'ROCK-2027',
      ]);

      const byPrice = await list('?minPrice=20&maxPrice=50');
      expect(byPrice.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'JAZZ-2027',
        'ROCK-2027',
      ]);

      const combined = await list(`?category=Music&minPrice=30&startDate=${start}`);
      expect(combined.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'ROCK-2027',
      ]);
    });

    it('returns an empty page when nothing matches, and 400 on contradictory filters', async () => {
      const none = await list('?name=does-not-exist');
      expect(none.status).toBe(200);
      expect(none.body.data).toEqual([]);
      expect(none.body.meta.total).toBe(0);
      expect((await list('?minPrice=50&maxPrice=10')).status).toBe(400);
      expect((await list('?startDate=2030-02-01&endDate=2030-01-01')).status).toBe(400);
      expect((await list('?startDate=not-a-date')).status).toBe(400);
    });

    it('ignores blank query parameters sent by search forms', async () => {
      const res = await list('?name=&venue=&category=&minPrice=&maxPrice=');
      expect(res.status).toBe(200);
      expect(res.body.meta.total).toBe(5);
    });

    it('lets only ADMINs include past events', async () => {
      const asAdmin = await list('?includePast=true', adminToken);
      expect(asAdmin.body.meta.total).toBe(6);
      const asUser = await list('?includePast=true');
      expect(asUser.body.meta.total).toBe(5);
    });
  });

  describe('GET /api/events/:id', () => {
    it('returns event details including seat availability', async () => {
      const res = await request(container.app)
        .get(`/api/events/${fixtures.events.soldout.id}`)
        .set(...bearer(userToken));
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        eventCode: 'SOLD-OUT',
        availableSeats: 0,
        totalSeats: 10,
        isSoldOut: true,
      });
    });

    it('returns 404 for unknown ids and 400 for malformed ids', async () => {
      const unknown = await request(container.app)
        .get('/api/events/00000000-0000-4000-8000-000000000000')
        .set(...bearer(userToken));
      expect(unknown.status).toBe(404);
      expect(unknown.body.error.code).toBe('EVENT_NOT_FOUND');
      await request(container.app)
        .get('/api/events/not-a-uuid')
        .set(...bearer(userToken))
        .expect(400);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('lets an ADMIN update fields; eventCode cannot be changed', async () => {
      const id = fixtures.events.rock.id;
      const res = await request(container.app)
        .put(`/api/events/${id}`)
        .set(...bearer(adminToken))
        .send({ name: 'Rock Night Reloaded', ticketPrice: 55 });
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        name: 'Rock Night Reloaded',
        ticketPrice: 55,
        eventCode: 'ROCK-2027',
      });

      const immutable = await request(container.app)
        .put(`/api/events/${id}`)
        .set(...bearer(adminToken))
        .send({ eventCode: 'OTHER' });
      expect(immutable.status).toBe(400);
      const empty = await request(container.app)
        .put(`/api/events/${id}`)
        .set(...bearer(adminToken))
        .send({});
      expect(empty.status).toBe(400);
    });

    it('forbids non-admins and reports 404 for unknown events', async () => {
      await request(container.app)
        .put(`/api/events/${fixtures.events.rock.id}`)
        .set(...bearer(userToken))
        .send({ name: 'Hacked' })
        .expect(403);
      await request(container.app)
        .put('/api/events/00000000-0000-4000-8000-000000000000')
        .set(...bearer(adminToken))
        .send({ name: 'Nope' })
        .expect(404);
    });

    it('adjusts available seats when total seats change and protects already-sold seats', async () => {
      const id = fixtures.events.jazz.id; // 50 total / 50 available
      await container.prisma.event.update({ where: { id }, data: { availableSeats: 30 } }); // 20 sold

      const grown = await request(container.app)
        .put(`/api/events/${id}`)
        .set(...bearer(adminToken))
        .send({ totalSeats: 80 });
      expect(grown.body.data).toMatchObject({ totalSeats: 80, availableSeats: 60 });

      const tooSmall = await request(container.app)
        .put(`/api/events/${id}`)
        .set(...bearer(adminToken))
        .send({ totalSeats: 10 });
      expect(tooSmall.status).toBe(409);
      expect(tooSmall.body.error.code).toBe('SEATS_BELOW_BOOKED');

      const shrunk = await request(container.app)
        .put(`/api/events/${id}`)
        .set(...bearer(adminToken))
        .send({ totalSeats: 20 });
      expect(shrunk.body.data).toMatchObject({
        totalSeats: 20,
        availableSeats: 0,
        isSoldOut: true,
      });
    });

    it('refuses to move an event into the past', async () => {
      const res = await request(container.app)
        .put(`/api/events/${fixtures.events.rock.id}`)
        .set(...bearer(adminToken))
        .send({ eventDate: new Date(Date.now() - DAY).toISOString() });
      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('lets an ADMIN delete an event without bookings', async () => {
      const id = fixtures.events.comedy.id;
      await request(container.app)
        .delete(`/api/events/${id}`)
        .set(...bearer(adminToken))
        .expect(200);
      expect(await container.prisma.event.findUnique({ where: { id } })).toBeNull();
      await request(container.app)
        .get(`/api/events/${id}`)
        .set(...bearer(userToken))
        .expect(404);
    });

    it('refuses to delete an event that has bookings (409) and keeps the data', async () => {
      const id = fixtures.events.rock.id;
      await container.prisma.booking.create({
        data: {
          userId: fixtures.users.alice.id,
          eventId: id,
          tickets: 1,
          ticketPriceAtBooking: '49.99',
          totalPrice: '49.99',
        },
      });
      const res = await request(container.app)
        .delete(`/api/events/${id}`)
        .set(...bearer(adminToken));
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_HAS_BOOKINGS');
      expect(await container.prisma.event.findUnique({ where: { id } })).not.toBeNull();
    });

    it('is admin-only and 404s on unknown ids', async () => {
      await request(container.app)
        .delete(`/api/events/${fixtures.events.rock.id}`)
        .set(...bearer(userToken))
        .expect(403);
      await request(container.app)
        .delete('/api/events/00000000-0000-4000-8000-000000000000')
        .set(...bearer(adminToken))
        .expect(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('adds seats to both total and available counts', async () => {
      const res = await request(container.app)
        .post(`/api/events/${fixtures.events.soldout.id}/add-seats`)
        .set(...bearer(adminToken))
        .send({ seats: 15 });
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ totalSeats: 25, availableSeats: 15, isSoldOut: false });
    });

    it.each([[0], [-5], [2.5], ['ten'], [1_000_001]])(
      'rejects seats=%p with 400',
      async (seats) => {
        const res = await request(container.app)
          .post(`/api/events/${fixtures.events.rock.id}/add-seats`)
          .set(...bearer(adminToken))
          .send({ seats });
        expect(res.status).toBe(400);
      },
    );

    it('is admin-only, 404s on unknown events and refuses events that already started', async () => {
      const id = fixtures.events.rock.id;
      await request(container.app)
        .post(`/api/events/${id}/add-seats`)
        .set(...bearer(userToken))
        .send({ seats: 5 })
        .expect(403);
      await request(container.app)
        .post('/api/events/00000000-0000-4000-8000-000000000000/add-seats')
        .set(...bearer(adminToken))
        .send({ seats: 5 })
        .expect(404);
      const past = await request(container.app)
        .post(`/api/events/${fixtures.events.past.id}/add-seats`)
        .set(...bearer(adminToken))
        .send({ seats: 5 });
      expect(past.status).toBe(400);
      expect(past.body.error.code).toBe('EVENT_ALREADY_STARTED');
    });
  });

  describe('Redis caching', () => {
    it('serves repeated reads from cache and invalidates on admin writes', async () => {
      const id = fixtures.events.rock.id;
      const get = () =>
        request(container.app)
          .get(`/api/events/${id}`)
          .set(...bearer(userToken));

      expect((await get()).body.data.name).toBe('Rock Night Live');
      // Change PostgreSQL behind the API's back: a cache hit must still return the old value.
      await container.prisma.event.update({ where: { id }, data: { name: 'Changed Directly' } });
      expect((await get()).body.data.name).toBe('Rock Night Live');

      // Any write through the API bumps the namespace version, so the next read hits PostgreSQL.
      await request(container.app)
        .put(`/api/events/${id}`)
        .set(...bearer(adminToken))
        .send({ description: 'New description' })
        .expect(200);
      const fresh = await get();
      expect(fresh.body.data.name).toBe('Changed Directly');
      expect(fresh.body.data.description).toBe('New description');
    });

    it('caches search results per query and invalidates them when an event is created', async () => {
      const search = () =>
        request(container.app)
          .get('/api/events?category=Music')
          .set(...bearer(userToken));
      expect((await search()).body.meta.total).toBe(2);

      await container.prisma.event.create({
        data: {
          eventCode: 'DIRECT-1',
          name: 'Direct',
          description: 'd',
          venue: 'v',
          category: 'Music',
          eventDate: new Date(Date.now() + DAY),
          ticketPrice: '5',
          totalSeats: 5,
          availableSeats: 5,
        },
      });
      expect((await search()).body.meta.total).toBe(2); // stale by design (TTL-bounded)

      await request(container.app)
        .post('/api/events')
        .set(...bearer(adminToken))
        .send(newEvent({ category: 'Music' }))
        .expect(201);
      expect((await search()).body.meta.total).toBe(4);
    });

    it('keeps working (reading from PostgreSQL) when Redis is unreachable', async () => {
      const degraded = await createTestContainer({ REDIS_URL: 'redis://127.0.0.1:6399' });
      try {
        // Tokens are stateless JWTs, so the access token from the healthy container remains valid.
        const res = await request(degraded.app)
          .get('/api/events')
          .set(...bearer(userToken));
        expect(res.status).toBe(200);
        expect(res.body.meta.total).toBe(5);
        const created = await request(degraded.app)
          .post('/api/events')
          .set(...bearer(adminToken))
          .send(newEvent({ eventCode: 'NO-REDIS' }));
        expect(created.status).toBe(201);
      } finally {
        await degraded.shutdown();
      }
    });
  });
});
