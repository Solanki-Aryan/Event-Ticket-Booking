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

describe('Booking API (PostgreSQL + Redis integration)', () => {
  let container: Container;
  let fixtures: LoadedFixtures;
  let aliceToken: string;
  let bobToken: string;
  let adminToken: string;

  const book = (eventId: string, tickets: unknown, token = aliceToken) =>
    request(container.app)
      .post(`/api/events/${eventId}/book`)
      .set(...bearer(token))
      .send({ tickets });
  const cancel = (bookingId: string, token = aliceToken) =>
    request(container.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set(...bearer(token));
  const seatsOf = async (eventId: string) =>
    (await container.prisma.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats;

  beforeAll(async () => {
    container = await createTestContainer();
  });
  afterAll(async () => {
    await container.shutdown();
  });
  beforeEach(async () => {
    await resetState(container);
    fixtures = await loadFixturesFromMongo(container);
    const { alice, bob, admin } = fixtures.users;
    aliceToken = (await login(container.app, alice.email, alice.password)).accessToken;
    bobToken = (await login(container.app, bob.email, bob.password)).accessToken;
    adminToken = (await login(container.app, admin.email, admin.password)).accessToken;
  });

  describe('POST /api/events/:id/book', () => {
    it('creates a permanent CONFIRMED booking and decreases availability', async () => {
      const eventId = fixtures.events.rock.id;
      const res = await book(eventId, 3);

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({
        eventId,
        tickets: 3,
        ticketPriceAtBooking: 49.99,
        totalPrice: 149.97,
        status: 'CONFIRMED',
        cancelledAt: null,
        canCancel: true,
        event: { eventCode: 'ROCK-2027', name: 'Rock Night Live' },
      });
      expect(await seatsOf(eventId)).toBe(97);

      const stored = await container.prisma.booking.findUniqueOrThrow({
        where: { id: res.body.data.id },
      });
      expect(stored.userId).toBe(fixtures.users.alice.id);
      expect(stored.totalPrice.toString()).toBe('149.97');
    });

    it('computes the total with exact decimal arithmetic', async () => {
      const res = await book(fixtures.events.rock.id, 7); // 49.99 * 7 (floating point would give 349.93000000000006)
      expect(res.body.data.totalPrice).toBe(349.93);
      const stored = await container.prisma.booking.findUniqueOrThrow({
        where: { id: res.body.data.id },
      });
      expect(stored.totalPrice.toString()).toBe('349.93');
    });

    it('keeps the price at booking time when the event price changes later', async () => {
      const eventId = fixtures.events.rock.id;
      const first = await book(eventId, 2);
      await request(container.app)
        .put(`/api/events/${eventId}`)
        .set(...bearer(adminToken))
        .send({ ticketPrice: 99 })
        .expect(200);
      const second = await book(eventId, 1);

      expect(second.body.data).toMatchObject({ ticketPriceAtBooking: 99, totalPrice: 99 });
      const mine = await request(container.app)
        .get('/api/bookings/me')
        .set(...bearer(aliceToken));
      const original = mine.body.data.find((b: { id: string }) => b.id === first.body.data.id);
      expect(original).toMatchObject({ ticketPriceAtBooking: 49.99, totalPrice: 99.98 });
    });

    it('allows booking exactly the remaining seats, which sells the event out', async () => {
      const eventId = fixtures.events.comedy.id; // 20 seats
      await book(eventId, 20).expect(201);
      expect(await seatsOf(eventId)).toBe(0);
      const again = await book(eventId, 1, bobToken);
      expect(again.status).toBe(409);
      expect(again.body.error.code).toBe('EVENT_SOLD_OUT');
    });

    it.each([[0], [-1], [1.5], ['2'], [null], [21], [undefined]])(
      'rejects ticket quantity %p with 400',
      async (tickets) => {
        const res = await book(fixtures.events.rock.id, tickets);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(await seatsOf(fixtures.events.rock.id)).toBe(100);
      },
    );

    it('rejects requests for more tickets than available seats (409) without changing anything', async () => {
      const eventId = fixtures.events.jazz.id;
      await container.prisma.event.update({ where: { id: eventId }, data: { availableSeats: 2 } });
      const res = await book(eventId, 3);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INSUFFICIENT_SEATS');
      expect(await seatsOf(eventId)).toBe(2);
      expect(await container.prisma.booking.count()).toBe(0);
    });

    it('rejects sold-out events (409) and events that already started (400)', async () => {
      const soldOut = await book(fixtures.events.soldout.id, 1);
      expect(soldOut.status).toBe(409);
      expect(soldOut.body.error.code).toBe('EVENT_SOLD_OUT');

      const past = await book(fixtures.events.past.id, 1);
      expect(past.status).toBe(400);
      expect(past.body.error.code).toBe('EVENT_ALREADY_STARTED');
      expect(await seatsOf(fixtures.events.past.id)).toBe(40);
    });

    it('returns 404 for unknown events, 400 for malformed ids and 401 when anonymous', async () => {
      expect((await book('00000000-0000-4000-8000-000000000000', 1)).status).toBe(404);
      expect((await book('nope', 1)).status).toBe(400);
      await request(container.app)
        .post(`/api/events/${fixtures.events.rock.id}/book`)
        .send({ tickets: 1 })
        .expect(401);
    });

    it('never oversells under concurrent single-ticket requests', async () => {
      const eventId = fixtures.events.jazz.id;
      await container.prisma.event.update({ where: { id: eventId }, data: { availableSeats: 5 } });

      const results = await Promise.all(
        Array.from({ length: 14 }, (_, i) => book(eventId, 1, i % 2 ? aliceToken : bobToken)),
      );
      const statuses = results.map((r) => r.status);

      expect(statuses.filter((s) => s === 201)).toHaveLength(5);
      expect(statuses.filter((s) => s === 409)).toHaveLength(9);
      expect(await seatsOf(eventId)).toBe(0);
      const sold = await container.prisma.booking.aggregate({
        where: { eventId },
        _sum: { tickets: true },
      });
      expect(sold._sum.tickets).toBe(5);
    });

    it('never oversells under concurrent multi-ticket requests', async () => {
      const eventId = fixtures.events.jazz.id;
      await container.prisma.event.update({ where: { id: eventId }, data: { availableSeats: 10 } });

      const results = await Promise.all(Array.from({ length: 6 }, () => book(eventId, 3)));
      expect(results.filter((r) => r.status === 201)).toHaveLength(3);
      expect(await seatsOf(eventId)).toBe(1);
    });

    it('invalidates cached event data so availability is fresh after a booking', async () => {
      const eventId = fixtures.events.rock.id;
      const read = () =>
        request(container.app)
          .get(`/api/events/${eventId}`)
          .set(...bearer(aliceToken));
      expect((await read()).body.data.availableSeats).toBe(100);
      await book(eventId, 4).expect(201);
      expect((await read()).body.data.availableSeats).toBe(96);
    });
  });

  describe('GET /api/bookings/me', () => {
    it("returns only the caller's bookings, newest first, with event details and cancel eligibility", async () => {
      const first = await book(fixtures.events.rock.id, 1);
      const second = await book(fixtures.events.jazz.id, 2);
      await book(fixtures.events.rock.id, 5, bobToken).expect(201);
      // A booking for an event that has since started cannot be cancelled any more.
      const started = await container.prisma.booking.create({
        data: {
          userId: fixtures.users.alice.id,
          eventId: fixtures.events.past.id,
          tickets: 1,
          ticketPriceAtBooking: '30',
          totalPrice: '30',
          bookedAt: new Date(Date.now() - 5 * DAY),
        },
      });

      const res = await request(container.app)
        .get('/api/bookings/me')
        .set(...bearer(aliceToken));
      expect(res.status).toBe(200);
      expect(res.body.data.map((b: { id: string }) => b.id)).toEqual([
        second.body.data.id,
        first.body.data.id,
        started.id,
      ]);
      expect(
        res.body.data.every((b: { event: { name: string } }) => typeof b.event.name === 'string'),
      ).toBe(true);
      expect(res.body.data.map((b: { canCancel: boolean }) => b.canCancel)).toEqual([
        true,
        true,
        false,
      ]);
      expect(res.body.meta).toEqual({ page: 1, limit: 10, total: 3, totalPages: 1 });
    });

    it('supports pagination and status filtering, and returns an empty list for new users', async () => {
      const a = await book(fixtures.events.rock.id, 1);
      await book(fixtures.events.rock.id, 1);
      await book(fixtures.events.rock.id, 1);
      await cancel(a.body.data.id).expect(200);

      const page = await request(container.app)
        .get('/api/bookings/me?limit=2&page=2')
        .set(...bearer(aliceToken));
      expect(page.body.data).toHaveLength(1);
      expect(page.body.meta).toMatchObject({ total: 3, totalPages: 2 });

      const cancelled = await request(container.app)
        .get('/api/bookings/me?status=CANCELLED')
        .set(...bearer(aliceToken));
      expect(cancelled.body.data).toHaveLength(1);
      expect(cancelled.body.data[0].status).toBe('CANCELLED');

      const empty = await request(container.app)
        .get('/api/bookings/me')
        .set(...bearer(bobToken));
      expect(empty.body.data).toEqual([]);
      expect(
        (
          await request(container.app)
            .get('/api/bookings/me?status=BOGUS')
            .set(...bearer(aliceToken))
        ).status,
      ).toBe(400);
    });

    it('requires authentication', async () => {
      await request(container.app).get('/api/bookings/me').expect(401);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels the booking, restores the seats and records the cancellation time', async () => {
      const eventId = fixtures.events.rock.id;
      const booked = await book(eventId, 4);
      expect(await seatsOf(eventId)).toBe(96);

      const res = await cancel(booked.body.data.id);
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ status: 'CANCELLED', canCancel: false });
      expect(res.body.data.cancelledAt).toEqual(expect.any(String));
      expect(await seatsOf(eventId)).toBe(100);
      const stored = await container.prisma.booking.findUniqueOrThrow({
        where: { id: booked.body.data.id },
      });
      expect(stored.status).toBe('CANCELLED');
      expect(stored.cancelledAt).not.toBeNull();
    });

    it('rejects a second cancellation (409) and does not restore seats twice', async () => {
      const eventId = fixtures.events.rock.id;
      const booked = await book(eventId, 4);
      await cancel(booked.body.data.id).expect(200);
      const again = await cancel(booked.body.data.id);

      expect(again.status).toBe(409);
      expect(again.body.error.code).toBe('ALREADY_CANCELLED');
      expect(await seatsOf(eventId)).toBe(100);
    });

    it('lets only the owner cancel (403 for other users and admins) and leaves data untouched', async () => {
      const eventId = fixtures.events.rock.id;
      const booked = await book(eventId, 2);
      for (const token of [bobToken, adminToken]) {
        const res = await cancel(booked.body.data.id, token);
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('FORBIDDEN');
      }
      expect(await seatsOf(eventId)).toBe(98);
      const stored = await container.prisma.booking.findUniqueOrThrow({
        where: { id: booked.body.data.id },
      });
      expect(stored.status).toBe('CONFIRMED');
    });

    it('refuses to cancel once the event has started', async () => {
      const booking = await container.prisma.booking.create({
        data: {
          userId: fixtures.users.alice.id,
          eventId: fixtures.events.past.id,
          tickets: 2,
          ticketPriceAtBooking: '30',
          totalPrice: '60',
        },
      });
      const res = await cancel(booking.id);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('CANCELLATION_WINDOW_CLOSED');
      expect(await seatsOf(fixtures.events.past.id)).toBe(40);
    });

    it('returns 404 / 400 / 401 for unknown, malformed and anonymous requests', async () => {
      expect((await cancel('00000000-0000-4000-8000-000000000000')).status).toBe(404);
      expect((await cancel('nope')).status).toBe(400);
      await request(container.app)
        .post('/api/bookings/00000000-0000-4000-8000-000000000000/cancel')
        .expect(401);
    });

    it('restores seats exactly once when the same booking is cancelled concurrently', async () => {
      const eventId = fixtures.events.rock.id;
      const booked = await book(eventId, 5);
      const results = await Promise.all(
        Array.from({ length: 4 }, () => cancel(booked.body.data.id)),
      );

      expect(results.filter((r) => r.status === 200)).toHaveLength(1);
      expect(results.filter((r) => r.status === 409)).toHaveLength(3);
      expect(await seatsOf(eventId)).toBe(100);
    });

    it('frees the seats for other users and allows re-booking, with fresh cached availability', async () => {
      const eventId = fixtures.events.comedy.id;
      const booked = await book(eventId, 20);
      expect((await book(eventId, 1, bobToken)).status).toBe(409);
      expect(
        (
          await request(container.app)
            .get(`/api/events/${eventId}`)
            .set(...bearer(bobToken))
        ).body.data.isSoldOut,
      ).toBe(true);

      await cancel(booked.body.data.id).expect(200);
      expect(
        (
          await request(container.app)
            .get(`/api/events/${eventId}`)
            .set(...bearer(bobToken))
        ).body.data.availableSeats,
      ).toBe(20);
      await book(eventId, 1, bobToken).expect(201);
    });
  });
});
