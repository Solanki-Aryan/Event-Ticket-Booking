import { KeyValueStore } from '../../common/interfaces/key-value-store';
import { Logger } from '../../common/utils/logger';

/**
 * Read-through JSON cache with namespace-version invalidation.
 *
 * Invalidating a namespace is a single INCR of its version counter; all keys written under older
 * versions become unreachable and expire through their TTL. This avoids KEYS/SCAN and is atomic.
 * Only API-shaped (JSON-safe) data must be cached. If Redis is down the loader is called directly,
 * so the database remains the single source of truth.
 */
export class CacheService {
  constructor(
    private readonly store: KeyValueStore,
    private readonly logger: Logger,
  ) {}

  async wrap<T>(
    namespace: string,
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    if (!this.store.isReady) return loader();

    const version = (await this.store.get(this.versionKey(namespace))) ?? '0';
    const cacheKey = `cache:${namespace}:v${version}:${key}`;

    const cached = await this.store.get(cacheKey);
    if (cached !== null) {
      try {
        return JSON.parse(cached) as T;
      } catch {
        this.logger.warn('Discarding corrupt cache entry', { cacheKey });
      }
    }

    const fresh = await loader();
    await this.store.set(cacheKey, JSON.stringify(fresh), ttlSeconds);
    return fresh;
  }

  async invalidateNamespace(namespace: string): Promise<void> {
    await this.store.incr(this.versionKey(namespace));
  }

  private versionKey(namespace: string): string {
    return `cache:${namespace}:version`;
  }
}
