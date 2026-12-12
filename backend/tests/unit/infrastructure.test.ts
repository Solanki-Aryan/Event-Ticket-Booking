import { CacheService } from '../../src/infrastructure/cache/cache.service';
import { RedisService } from '../../src/infrastructure/redis/redis.service';
import { TokenService } from '../../src/infrastructure/security/token.service';
import { BcryptPasswordHasher } from '../../src/infrastructure/security/password-hasher';
import { Logger } from '../../src/common/utils/logger';
import { loadConfig } from '../../src/config/environment.config';
import { parseDateInput } from '../../src/common/utils/dates';
import { FakeKeyValueStore } from '../helpers/fakes';

const logger = new Logger('silent');

describe('CacheService (Redis mocked)', () => {
  it('loads once, serves hits from cache, and reloads after namespace invalidation', async () => {
    const cache = new CacheService(new FakeKeyValueStore(), logger);
    const loader = jest.fn().mockResolvedValueOnce({ v: 1 }).mockResolvedValueOnce({ v: 2 });
    expect(await cache.wrap('ns', 'k', 60, loader)).toEqual({ v: 1 });
    expect(await cache.wrap('ns', 'k', 60, loader)).toEqual({ v: 1 });
    expect(loader).toHaveBeenCalledTimes(1);
    await cache.invalidateNamespace('ns');
    expect(await cache.wrap('ns', 'k', 60, loader)).toEqual({ v: 2 });
  });

  it('bypasses the cache entirely when the store is not ready', async () => {
    const store = new FakeKeyValueStore();
    store.isReady = false;
    const loader = jest.fn().mockResolvedValue('fresh');
    const cache = new CacheService(store, logger);
    expect(await cache.wrap('ns', 'k', 60, loader)).toBe('fresh');
    expect(await cache.wrap('ns', 'k', 60, loader)).toBe('fresh');
    expect(loader).toHaveBeenCalledTimes(2);
    expect(store.data.size).toBe(0);
  });

  it('discards corrupt cache entries and does not cache loader failures', async () => {
    const store = new FakeKeyValueStore();
    const cache = new CacheService(store, logger);
    store.data.set('cache:ns:v0:k', '{not json');
    expect(await cache.wrap('ns', 'k', 60, async () => 'recovered')).toBe('recovered');
    await expect(
      cache.wrap('ns', 'bad', 60, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(store.data.has('cache:ns:v0:bad')).toBe(false);
  });
});

describe('RedisService (ioredis client mocked)', () => {
  const makeClient = (overrides: Record<string, unknown> = {}) => ({
    status: 'ready',
    get: jest.fn().mockResolvedValue('x'),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(2),
    incr: jest.fn().mockResolvedValue(3),
    exists: jest.fn().mockResolvedValue(1),
    ping: jest.fn().mockResolvedValue('PONG'),
    connect: jest.fn().mockResolvedValue(undefined),
    quit: jest.fn().mockResolvedValue('OK'),
    disconnect: jest.fn(),
    ...overrides,
  });

  it('delegates operations to the client', async () => {
    const client = makeClient();
    const svc = new RedisService(client as never, logger);
    expect(svc.isReady).toBe(true);
    expect(await svc.get('a')).toBe('x');
    expect(await svc.set('a', '1', 10)).toBe(true);
    expect(client.set).toHaveBeenCalledWith('a', '1', 'EX', 10);
    expect(await svc.set('a', '1')).toBe(true);
    expect(await svc.del('a', 'b')).toBe(2);
    expect(await svc.del()).toBe(0);
    expect(await svc.incr('c')).toBe(3);
    expect(await svc.exists('a')).toBe(true);
    expect(await svc.ping()).toBe(true);
    await svc.connect();
    await svc.disconnect();
  });

  it('returns neutral values instead of throwing when Redis fails', async () => {
    const fail = jest.fn().mockRejectedValue(new Error('down'));
    const client = makeClient({
      get: fail,
      set: fail,
      del: fail,
      incr: fail,
      exists: fail,
      ping: fail,
      connect: fail,
      quit: fail,
      status: 'end',
    });
    const svc = new RedisService(client as never, logger);
    await svc.connect();
    expect(svc.isReady).toBe(false);
    expect(await svc.get('a')).toBeNull();
    expect(await svc.set('a', '1', 5)).toBe(false);
    expect(await svc.del('a')).toBe(0);
    expect(await svc.incr('a')).toBeNull();
    expect(await svc.exists('a')).toBe(false);
    expect(await svc.ping()).toBe(false);
    await svc.disconnect();
    expect(client.disconnect).toHaveBeenCalled();
  });
});

describe('TokenService', () => {
  const options = {
    accessSecret: 'a'.repeat(40),
    refreshSecret: 'b'.repeat(40),
    accessTtlSeconds: 60,
    refreshTtlSeconds: 120,
    issuer: 'iss',
    audience: 'aud',
  };
  const service = new TokenService(options);

  it('round-trips access and refresh tokens', () => {
    const access = service.signAccessToken({ sub: 'u1', role: 'ADMIN', sid: 's1' });
    expect(service.verifyAccessToken(access)).toEqual({ sub: 'u1', role: 'ADMIN', sid: 's1' });
    const { token, expiresAt } = service.signRefreshToken({ sub: 'u1', sid: 's1', jti: 'j1' });
    expect(service.verifyRefreshToken(token)).toEqual({ sub: 'u1', sid: 's1', jti: 'j1' });
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(service.accessTtlSeconds).toBe(60);
    expect(service.refreshTtlSeconds).toBe(120);
  });

  it('keeps token types and secrets separate', () => {
    const access = service.signAccessToken({ sub: 'u1', role: 'USER', sid: 's1' });
    const { token } = service.signRefreshToken({ sub: 'u1', sid: 's1', jti: 'j1' });
    expect(() => service.verifyRefreshToken(access)).toThrow();
    expect(() => service.verifyAccessToken(token)).toThrow();
  });

  it('rejects tokens with an unsupported algorithm', () => {
    const jwt = require('jsonwebtoken');
    const none = jwt.sign({ sub: 'u1', role: 'ADMIN', sid: 's', typ: 'access' }, '', {
      algorithm: 'none',
      issuer: 'iss',
      audience: 'aud',
    });
    expect(() => service.verifyAccessToken(none)).toThrow();
  });
});

describe('BcryptPasswordHasher', () => {
  it('hashes with salt and verifies', async () => {
    const hasher = new BcryptPasswordHasher(4);
    const [h1, h2] = await Promise.all([hasher.hash('Secret123'), hasher.hash('Secret123')]);
    expect(h1).not.toBe(h2);
    expect(await hasher.compare('Secret123', h1)).toBe(true);
    expect(await hasher.compare('wrong', h1)).toBe(false);
  });
});

describe('loadConfig', () => {
  const base = {
    DATABASE_URL: 'postgresql://x',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
  };

  it('applies defaults and parses lists/booleans', () => {
    const c = loadConfig({
      ...base,
      CORS_ORIGINS: 'http://a.test, http://b.test',
      COOKIE_SECURE: 'true',
    });
    expect(c.PORT).toBe(4000);
    expect(c.CORS_ORIGINS).toEqual(['http://a.test', 'http://b.test']);
    expect(c.COOKIE_SECURE).toBe(true);
    expect(c.JWT_ACCESS_TTL_SECONDS).toBe(900);
  });

  it.each([
    ['missing database url', { ...base, DATABASE_URL: undefined }],
    ['short secret', { ...base, JWT_ACCESS_SECRET: 'short' }],
    ['identical secrets', { ...base, JWT_REFRESH_SECRET: base.JWT_ACCESS_SECRET }],
    ['insecure cookies in production', { ...base, NODE_ENV: 'production' }],
  ])('rejects %s', (_n, env) => {
    expect(() => loadConfig(env as NodeJS.ProcessEnv)).toThrow(/Invalid environment configuration/);
  });
});

describe('parseDateInput', () => {
  it('handles date-only, ISO and invalid values', () => {
    expect(parseDateInput('2030-01-02')?.toISOString()).toBe('2030-01-02T00:00:00.000Z');
    expect(parseDateInput('2030-01-02', true)?.toISOString()).toBe('2030-01-02T23:59:59.999Z');
    expect(parseDateInput('2030-01-02T10:00:00Z')?.toISOString()).toBe('2030-01-02T10:00:00.000Z');
    expect(parseDateInput('nope')).toBeNull();
    expect(parseDateInput('2030-13-45')).toBeNull();
  });
});

describe('Logger', () => {
  it('writes JSON lines at or above its level only', () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const l = new Logger('info');
    l.debug('hidden');
    l.info('shown', { a: 1 });
    l.warn('w');
    l.error('e');
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0][0] as string)).toMatchObject({
      level: 'info',
      message: 'shown',
      a: 1,
    });
    expect(errorSpy).toHaveBeenCalledTimes(2);
    log.mockRestore();
    errorSpy.mockRestore();
  });
});
