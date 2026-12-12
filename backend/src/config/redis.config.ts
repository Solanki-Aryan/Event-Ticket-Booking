import Redis from 'ioredis';
import { Logger } from '../common/utils/logger';

/**
 * Creates an ioredis client that fails fast instead of queueing commands while Redis is down.
 * Callers (RedisService) treat Redis as an optimisation layer and degrade gracefully.
 */
export function createRedisClient(url: string, logger: Logger): Redis {
  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 3000,
    retryStrategy: (attempt) => Math.min(attempt * 250, 5000),
  });

  let lastErrorLoggedAt = 0;
  client.on('error', (error: Error) => {
    const now = Date.now();
    if (now - lastErrorLoggedAt > 10_000) {
      lastErrorLoggedAt = now;
      logger.warn('Redis connection error', { message: error.message });
    }
  });
  client.on('ready', () => logger.info('Redis connection ready'));
  return client;
}
