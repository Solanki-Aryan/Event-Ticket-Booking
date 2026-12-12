import { Collection, Db, MongoClient } from 'mongodb';
import { EventFixture, UserFixture, eventFixtures, userFixtures } from '../fixtures/fixture-data';

/**
 * MongoDB is the *test-data store*: fixture definitions are written to it and read back by tests.
 * It is never used by the application, and it is NOT used to assert PostgreSQL behaviour –
 * all persistence assertions run against a real PostgreSQL database.
 */
export class MongoFixtureStore {
  private client: MongoClient | null = null;
  private db: Db | null = null;

  async connect(uri = process.env.MONGODB_URI as string): Promise<void> {
    this.client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    await this.client.connect();
    this.db = this.client.db('etbs_test_fixtures');
  }

  async seed(): Promise<void> {
    const users = this.collection<UserFixture>('users');
    const events = this.collection<EventFixture>('events');
    await Promise.all([users.deleteMany({}), events.deleteMany({})]);
    await users.insertMany(userFixtures.map((fixture) => ({ ...fixture })));
    await events.insertMany(eventFixtures.map((fixture) => ({ ...fixture })));
  }

  async getUsers(): Promise<UserFixture[]> {
    return this.collection<UserFixture>('users')
      .find({}, { projection: { _id: 0 } })
      .toArray();
  }

  async getEvents(): Promise<EventFixture[]> {
    return this.collection<EventFixture>('events')
      .find({}, { projection: { _id: 0 } })
      .toArray();
  }

  async disconnect(): Promise<void> {
    await this.client?.close();
    this.client = null;
    this.db = null;
  }

  private collection<T extends object>(name: string): Collection<T> {
    if (!this.db) throw new Error('MongoFixtureStore is not connected');
    return this.db.collection<T>(name);
  }
}
