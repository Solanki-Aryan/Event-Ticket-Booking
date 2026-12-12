import { Express } from 'express';
import request, { Response } from 'supertest';
import { buildContainer, Container } from '../../src/container';
import { loadConfig, AppConfig } from '../../src/config/environment.config';
import { MongoFixtureStore } from './mongo-fixture-store';
import { UserFixture } from '../fixtures/fixture-data';

export async function createTestContainer(overrides: Partial<AppConfig> = {}): Promise<Container> {
  return buildContainer({ ...loadConfig(), ...overrides });
}

/** Removes all rows and flushes the isolated Redis test database. */
export async function resetState(container: Container): Promise<void> {
  await container.prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "refresh_tokens","bookings","events","users" RESTART IDENTITY CASCADE',
  );
  await container.redisClient.flushdb();
}

export interface LoadedFixtures {
  users: Record<string, { id: string; email: string; password: string }>;
  events: Record<string, { id: string; eventCode: string }>;
}

/** Reads fixture documents from MongoDB and persists them in PostgreSQL. */
export async function loadFixturesFromMongo(container: Container): Promise<LoadedFixtures> {
  const store = new MongoFixtureStore();
  await store.connect();
  try {
    await store.seed();
    const [users, events] = await Promise.all([store.getUsers(), store.getEvents()]);
    const loaded: LoadedFixtures = { users: {}, events: {} };

    for (const fixture of users as UserFixture[]) {
      const created = await container.prisma.user.create({
        data: {
          firstName: fixture.firstName,
          lastName: fixture.lastName,
          email: fixture.email,
          password: await container.passwordHasher.hash(fixture.password),
          role: fixture.role,
          isActive: fixture.isActive,
        },
      });
      loaded.users[fixture.key] = {
        id: created.id,
        email: fixture.email,
        password: fixture.password,
      };
    }
    for (const fixture of events) {
      const created = await container.prisma.event.create({
        data: {
          eventCode: fixture.eventCode,
          name: fixture.name,
          description: fixture.description,
          venue: fixture.venue,
          category: fixture.category,
          eventDate: new Date(Date.now() + fixture.daysFromNow * 24 * 60 * 60 * 1000),
          ticketPrice: fixture.ticketPrice,
          totalSeats: fixture.totalSeats,
          availableSeats: fixture.availableSeats,
        },
      });
      loaded.events[fixture.key] = { id: created.id, eventCode: fixture.eventCode };
    }
    return loaded;
  } finally {
    await store.disconnect();
  }
}

export function extractRefreshCookie(res: Response): string | undefined {
  const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  const found = cookies.find((cookie) => cookie.startsWith('refreshToken='));
  return found?.split(';')[0];
}

export interface Session {
  accessToken: string;
  refreshCookie: string;
}

export async function login(app: Express, email: string, password: string): Promise<Session> {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  if (res.status !== 200)
    throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return {
    accessToken: res.body.data.accessToken as string,
    refreshCookie: extractRefreshCookie(res) as string,
  };
}

export const bearer = (token: string): [string, string] => ['Authorization', `Bearer ${token}`];

export const validRegistration = {
  firstName: 'Carol',
  lastName: 'Clark',
  email: 'carol@example.test',
  password: 'CarolPassw0rd!',
};
