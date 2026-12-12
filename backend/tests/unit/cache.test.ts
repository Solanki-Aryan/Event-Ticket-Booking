import { Logger } from '../../src/common/utils/logger';
import { CacheService } from '../../src/infrastructure/cache/cache.service';
import { FakeKeyValueStore } from '../helpers/fakes';

describe('CacheService', () => {
  const logger = new Logger('silent');

  it('serves cached values and invalidates a namespace', async () => {
    const store = new FakeKeyValueStore();
    const cache = new CacheService(store, logger);
    const loader = jest
      .fn()
      .mockResolvedValueOnce({ value: 1 })
      .mockResolvedValueOnce({ value: 2 });

    expect(await cache.wrap('events', 'list', 60, loader)).toEqual({ value: 1 });
    expect(await cache.wrap('events', 'list', 60, loader)).toEqual({ value: 1 });
    expect(loader).toHaveBeenCalledTimes(1);

    await cache.invalidateNamespace('events');
    expect(await cache.wrap('events', 'list', 60, loader)).toEqual({ value: 2 });
  });

  it('bypasses cache when Redis is not ready', async () => {
    const store = new FakeKeyValueStore();
    store.isReady = false;
    const cache = new CacheService(store, logger);
    const loader = jest.fn().mockResolvedValue('fresh');

    expect(await cache.wrap('events', 'list', 60, loader)).toBe('fresh');
    expect(await cache.wrap('events', 'list', 60, loader)).toBe('fresh');
    expect(loader).toHaveBeenCalledTimes(2);
  });
});
