/** Abstraction over Redis so services can be unit-tested with an in-memory fake. */
export interface KeyValueStore {
  readonly isReady: boolean;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<boolean>;
  del(...keys: string[]): Promise<number>;
  incr(key: string): Promise<number | null>;
  exists(key: string): Promise<boolean>;
}
