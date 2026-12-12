import { Decimal } from '../../src/common/utils/money';
import { Logger } from '../../src/common/utils/logger';
import { CacheService } from '../../src/infrastructure/cache/cache.service';
import { BookingService } from '../../src/modules/bookings/services/booking.service';
import { EventService } from '../../src/modules/events/services/event.service';
import { UserService } from '../../src/modules/users/services/user.service';
import { TokenSessionService } from '../../src/modules/auth/services/token-session.service';
import { authorize } from '../../src/middleware/authorization.middleware';
import { createErrorHandler } from '../../src/middleware/error-handler.middleware';
import { AppError } from '../../src/common/exceptions/app-error';
import { bookTicketsSchema } from '../../src/modules/bookings/dto/booking.dto';
import { createEventSchema, eventSearchSchema } from '../../src/modules/events/dto/event.dto';
import { FakeKeyValueStore } from '../helpers/fakes';

const logger = new Logger('silent');
const NOW = new Date('2030-01-01T12:00:00Z');
const runner = { run: async <T>(work: (tx: never) => Promise<T>) => work({} as never) };
const event = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  eventCode: 'E1',
  name: 'n',
  description: 'd',
  venue: 'v',
  category: 'c',
  eventDate: new Date('2030-02-01T12:00:00Z'),
  ticketPrice: new Decimal('10.10'),
  totalSeats: 10,
  availableSeats: 5,
  imageUrl: null,
  createdAt: NOW,
  updatedAt: NOW,
  ...over,
});

describe('BookingService business rules (repositories mocked)', () => {
  const build = (reserve: boolean, found: unknown) => {
    const events = {
      reserveSeats: jest.fn().mockResolvedValue(reserve),
      findById: jest.fn().mockResolvedValue(found),
      releaseSeats: jest.fn(),
    };
    const bookings = {
      create: jest
        .fn()
        .mockImplementation(async (d) => ({
          ...d,
          id: 'b1',
          status: 'CONFIRMED',
          bookedAt: NOW,
          cancelledAt: null,
          createdAt: NOW,
          updatedAt: NOW,
          event: {
            id: 'e1',
            eventCode: 'E1',
            name: 'n',
            venue: 'v',
            eventDate: new Date('2030-02-01'),
            imageUrl: null,
          },
        })),
      findByIdWithEvent: jest.fn(),
      listByUser: jest.fn(),
      markCancelled: jest.fn(),
    };
    const cache = new CacheService(new FakeKeyValueStore(), logger);
    const spy = jest.spyOn(cache, 'invalidateNamespace');
    return {
      events,
      bookings,
      spy,
      service: new BookingService(
        bookings as never,
        events as never,
        runner as never,
        cache,
        () => NOW,
      ),
    };
  };

  it('prices the booking from the event price using decimal arithmetic', async () => {
    const { service, bookings, spy } = build(true, event());
    const result = await service.book('u1', 'e1', { tickets: 3 });
    expect(result.totalPrice).toBe(30.3);
    expect(bookings.create.mock.calls[0][0].totalPrice.toString()).toBe('30.3');
    expect(spy).toHaveBeenCalledWith('events');
  });

  it.each([
    ['unknown event', true, null, 'EVENT_NOT_FOUND'],
    ['started event', false, event({ eventDate: new Date('2029-01-01') }), 'EVENT_ALREADY_STARTED'],
    ['sold out', false, event({ availableSeats: 0 }), 'EVENT_SOLD_OUT'],
    ['not enough seats', false, event({ availableSeats: 2 }), 'INSUFFICIENT_SEATS'],
  ])('rejects %s', async (_n, reserve, found, code) => {
    const { service, bookings, spy } = build(reserve, found);
    await expect(service.book('u1', 'e1', { tickets: 3 })).rejects.toMatchObject({ code });
    expect(bookings.create).not.toHaveBeenCalled();
    expect(spy).not.toHaveBeenCalled();
  });

  it('refuses to cancel when markCancelled loses a race', async () => {
    const { service, bookings, events } = build(true, event());
    bookings.findByIdWithEvent.mockResolvedValue({
      id: 'b1',
      userId: 'u1',
      eventId: 'e1',
      tickets: 2,
      status: 'CONFIRMED',
      event: { eventDate: new Date('2030-02-01') },
    });
    bookings.markCancelled.mockResolvedValue(false);
    await expect(service.cancel('u1', 'b1')).rejects.toMatchObject({ code: 'ALREADY_CANCELLED' });
    expect(events.releaseSeats).not.toHaveBeenCalled();
  });
});

describe('EventService (repositories mocked)', () => {
  it('sends upcoming-only filters for users and none for admins with includePast', async () => {
    const repo = { search: jest.fn().mockResolvedValue({ items: [event()], total: 1 }) };
    const service = new EventService(
      repo as never,
      runner as never,
      new CacheService(new FakeKeyValueStore(), logger),
      () => NOW,
    );
    const q = eventSearchSchema.parse({ includePast: 'true' });
    await service.search(q, 'USER');
    expect(repo.search.mock.calls[0][0].after).toEqual(NOW);
    await service.search(q, 'ADMIN');
    expect(repo.search.mock.calls[1][0].after).toBeUndefined();
  });

  it('maps unique violations on create to 409 and rejects past dates', async () => {
    const repo = {
      findByCode: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockRejectedValue({ code: 'P2002' }),
    };
    const service = new EventService(
      repo as never,
      runner as never,
      new CacheService(new FakeKeyValueStore(), logger),
      () => NOW,
    );
    const dto = createEventSchema.parse({
      eventCode: 'abc',
      name: 'n',
      description: 'd',
      venue: 'v',
      category: 'c',
      eventDate: '2031-01-01T00:00:00Z',
      ticketPrice: 1,
      totalSeats: 1,
    });
    await expect(service.create(dto)).rejects.toMatchObject({ code: 'EVENT_CODE_EXISTS' });
    await expect(
      service.create({ ...dto, eventDate: new Date('2020-01-01') }),
    ).rejects.toMatchObject({ code: 'EVENT_DATE_IN_PAST' });
    repo.create.mockRejectedValue(new Error('other'));
    await expect(service.create(dto)).rejects.toThrow('other');
  });
});

describe('UserService', () => {
  it('maps a unique-violation race on create to 409 and rethrows other errors', async () => {
    const users = {
      findByEmail: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockRejectedValue({ code: 'P2002' }),
      findById: jest.fn().mockResolvedValue(null),
    };
    const service = new UserService(users as never, {
      hash: async () => 'h',
      compare: async () => true,
    });
    const dto = { firstName: 'a', lastName: 'b', email: 'A@B.co', password: 'Passw0rd1' };
    await expect(service.createUser(dto)).rejects.toMatchObject({ code: 'EMAIL_ALREADY_EXISTS' });
    users.create.mockRejectedValue(new Error('db'));
    await expect(service.createUser(dto)).rejects.toThrow('db');
    await expect(service.getProfile('x')).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
  });
});

describe('TokenSessionService (Redis mocked)', () => {
  it('tracks, rotates and revokes sessions', async () => {
    const store = new FakeKeyValueStore();
    const s = new TokenSessionService(store);
    await s.start('s1', { userId: 'u', currentTokenId: 't1', createdAt: 'x' }, 100);
    expect((await s.get('s1'))?.currentTokenId).toBe('t1');
    await s.rotate('s1', 't2', 100);
    expect((await s.get('s1'))?.currentTokenId).toBe('t2');
    await s.rotate('missing', 't3', 100);
    expect(await s.isSessionRevoked('s1')).toBe(false);
    await s.revoke('s1', 60);
    expect(await s.get('s1')).toBeNull();
    expect(await s.isSessionRevoked('s1')).toBe(true);
    store.data.set('auth:session:bad', '{oops');
    expect(await s.get('bad')).toBeNull();
  });
});

describe('middleware', () => {
  it('authorize rejects roles that are not allowed and unauthenticated requests', () => {
    const next = jest.fn();
    authorize('ADMIN')({} as never, { locals: { auth: { role: 'USER' } } } as never, next);
    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 403 });
    authorize('ADMIN')({} as never, { locals: {} } as never, next);
    expect(next.mock.calls[1][0]).toMatchObject({ statusCode: 401 });
    authorize('ADMIN')({} as never, { locals: { auth: { role: 'ADMIN' } } } as never, next);
    expect(next.mock.calls[2][0]).toBeUndefined();
  });

  it('error handler hides internals of unexpected errors', () => {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const handler = createErrorHandler(logger);
    handler(new Error('secret db details'), {} as never, res as never, jest.fn());
    expect(res.status).toHaveBeenCalledWith(500);
    expect(JSON.stringify(res.json.mock.calls[0][0])).not.toContain('secret');
    handler(new AppError(418, 'TEAPOT', 'short'), {} as never, res as never, jest.fn());
    expect(res.status).toHaveBeenLastCalledWith(418);
  });
});

describe('DTO schemas', () => {
  it('validate ticket quantities', () => {
    expect(bookTicketsSchema.safeParse({ tickets: 2 }).success).toBe(true);
    for (const bad of [0, 1.2, '3', 21, undefined])
      expect(bookTicketsSchema.safeParse({ tickets: bad }).success).toBe(false);
  });
});
