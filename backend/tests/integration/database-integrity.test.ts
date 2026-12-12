import { Container } from '../../src/container';
import { PrismaEventRepository } from '../../src/modules/events/repositories/event.repository';
import { PrismaTransactionRunner } from '../../src/infrastructure/database/prisma-transaction-runner';
import {
  createTestContainer,
  loadFixturesFromMongo,
  LoadedFixtures,
  resetState,
} from '../helpers/test-helpers';

/**
 * These tests exercise PostgreSQL itself (via Prisma): constraints, foreign keys, cascades,
 * transactions and concurrent seat updates. MongoDB is only the source of the fixture data.
 */
describe('PostgreSQL integrity (Prisma)', () => {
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

  const rejection = async (promise: Promise<unknown>): Promise<string> => {
    try {
      await promise;
    } catch (error) {
      return `${(error as { code?: string }).code ?? ''} ${(error as Error).message}`;
    }
    throw new Error('Expected the database to reject the operation');
  };

  it('enforces unique e-mail, event code and refresh-token hash', async () => {
    expect(
      await rejection(
        container.prisma.user.create({
          data: {
            firstName: 'X',
            lastName: 'Y',
            email: fixtures.users.alice.email,
            password: 'hash',
          },
        }),
      ),
    ).toContain('P2002');
    expect(
      await rejection(
        container.prisma.event.create({
          data: {
            eventCode: 'ROCK-2027',
            name: 'n',
            description: 'd',
            venue: 'v',
            category: 'c',
            eventDate: new Date(Date.now() + 1e8),
            ticketPrice: '1',
            totalSeats: 1,
            availableSeats: 1,
          },
        }),
      ),
    ).toContain('P2002');
    const row = {
      userId: fixtures.users.alice.id,
      sessionId: '11111111-1111-4111-8111-111111111111',
      tokenHash: 'a'.repeat(64),
      expiresAt: new Date(Date.now() + 1e6),
    };
    await container.prisma.refreshToken.create({ data: row });
    expect(await rejection(container.prisma.refreshToken.create({ data: row }))).toContain('P2002');
  });

  it('enforces foreign keys and RESTRICT deletes for users and events with bookings', async () => {
    expect(
      await rejection(
        container.prisma.booking.create({
          data: {
            userId: '00000000-0000-4000-8000-000000000000',
            eventId: fixtures.events.rock.id,
            tickets: 1,
            ticketPriceAtBooking: '1',
            totalPrice: '1',
          },
        }),
      ),
    ).toContain('P2003');

    await container.prisma.booking.create({
      data: {
        userId: fixtures.users.alice.id,
        eventId: fixtures.events.rock.id,
        tickets: 1,
        ticketPriceAtBooking: '1',
        totalPrice: '1',
      },
    });
    expect(
      await rejection(container.prisma.user.delete({ where: { id: fixtures.users.alice.id } })),
    ).toContain('P2003');
    expect(
      await rejection(container.prisma.event.delete({ where: { id: fixtures.events.rock.id } })),
    ).toContain('P2003');
  });

  it('cascades refresh-token deletion when a user is deleted', async () => {
    await container.prisma.refreshToken.create({
      data: {
        userId: fixtures.users.bob.id,
        sessionId: '22222222-2222-4222-8222-222222222222',
        tokenHash: 'b'.repeat(64),
        expiresAt: new Date(Date.now() + 1e6),
      },
    });
    await container.prisma.user.delete({ where: { id: fixtures.users.bob.id } });
    expect(await container.prisma.refreshToken.count()).toBe(0);
  });

  it('rejects negative or over-capacity seat counts at the database level (CHECK constraints)', async () => {
    const id = fixtures.events.rock.id;
    expect(
      await rejection(
        container.prisma
          .$executeRaw`UPDATE events SET "availableSeats" = -1 WHERE id = ${id}::uuid`,
      ),
    ).toMatch(/availableSeats_non_negative|check constraint/i);
    expect(
      await rejection(
        container.prisma
          .$executeRaw`UPDATE events SET "availableSeats" = 101 WHERE id = ${id}::uuid`,
      ),
    ).toMatch(/lte_total|check constraint/i);
    expect(
      await rejection(
        container.prisma.booking.create({
          data: {
            userId: fixtures.users.alice.id,
            eventId: id,
            tickets: 0,
            ticketPriceAtBooking: '1',
            totalPrice: '0',
          },
        }),
      ),
    ).toMatch(/tickets_positive|check constraint/i);
  });

  it('stores money as exact decimals', async () => {
    const event = await container.prisma.event.findUniqueOrThrow({
      where: { id: fixtures.events.rock.id },
    });
    expect(event.ticketPrice.toString()).toBe('49.99');
    const updated = await container.prisma.event.update({
      where: { id: event.id },
      data: { ticketPrice: '0.1' },
    });
    expect(updated.ticketPrice.plus('0.2').toString()).toBe('0.3');
  });

  it('rolls back every change of a transaction when a later step fails', async () => {
    const runner = new PrismaTransactionRunner(container.prisma);
    const repo = new PrismaEventRepository(container.prisma);
    const id = fixtures.events.rock.id;

    await expect(
      runner.run(async (tx) => {
        expect(await repo.reserveSeats(id, 10, new Date(), tx)).toBe(true);
        throw new Error('simulated failure after seats were reserved');
      }),
    ).rejects.toThrow('simulated failure');

    const after = await container.prisma.event.findUniqueOrThrow({ where: { id } });
    expect(after.availableSeats).toBe(100);
  });

  it('serialises concurrent seat reservations so availability never goes negative', async () => {
    const runner = new PrismaTransactionRunner(container.prisma);
    const repo = new PrismaEventRepository(container.prisma);
    const id = fixtures.events.jazz.id;
    await container.prisma.event.update({ where: { id }, data: { availableSeats: 7 } });

    const outcomes = await Promise.all(
      Array.from({ length: 25 }, () =>
        runner.run((tx) => repo.reserveSeats(id, 1, new Date(), tx)),
      ),
    );

    expect(outcomes.filter(Boolean)).toHaveLength(7);
    const after = await container.prisma.event.findUniqueOrThrow({ where: { id } });
    expect(after.availableSeats).toBe(0);
  });

  it('refuses to reserve seats for events that already started', async () => {
    const runner = new PrismaTransactionRunner(container.prisma);
    const repo = new PrismaEventRepository(container.prisma);
    expect(
      await runner.run((tx) => repo.reserveSeats(fixtures.events.past.id, 1, new Date(), tx)),
    ).toBe(false);
  });
});
