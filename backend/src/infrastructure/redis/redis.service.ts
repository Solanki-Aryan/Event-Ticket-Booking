import Redis from 'ioredis';
import { KeyValueStore } from '../../common/interfaces/key-value-store';
import { Logger } from '../../common/utils/logger';

/**
 * Thin, failure-tolerant wrapper around ioredis. Every operation swallows connection errors and
 * returns a neutral value, because Redis is an optimisation/session layer – never the source of truth.
 */
export class RedisService implements KeyValueStore {
  constructor(
    private readonly client: Redis,
    private readonly logger: Logger,
  ) {}

  async connect(): Promise<void> {
    try {
      await this.client.connect();
    } catch (error) {
      this.logger.warn('Redis unavailable at start-up; continuing without cache', {
        message: (error as Error).message,
      });
    }
  }

  get isReady(): boolean {
    return this.client.status === 'ready';
  }

  async get(key: string): Promise<string | null> {
    return this.safe(() => this.client.get(key), null);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<boolean> {
    const result = await this.safe(
      () =>
        ttlSeconds ? this.client.set(key, value, 'EX', ttlSeconds) : this.client.set(key, value),
      null,
    );
    return result === 'OK';
  }

  async del(...keys: string[]): Promise<number> {
    if (keys.length === 0) return 0;
    return this.safe(() => this.client.del(...keys), 0);
  }

  async incr(key: string): Promise<number | null> {
    return this.safe(() => this.client.incr(key), null);
  }

  async exists(key: string): Promise<boolean> {
    return (await this.safe(() => this.client.exists(key), 0)) > 0;
  }

  async ping(): Promise<boolean> {
    return (await this.safe(() => this.client.ping(), null)) === 'PONG';
  }

  async disconnect(): Promise<void> {
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }

  private async safe<T>(operation: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      this.logger.warn('Redis operation failed', { message: (error as Error).message });
      return fallback;
    }
  }
}
