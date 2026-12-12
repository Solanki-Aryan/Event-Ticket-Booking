import { KeyValueStore } from '../../src/common/interfaces/key-value-store';

/** In-memory KeyValueStore used by unit tests (Redis is mocked, not contacted). */
export class FakeKeyValueStore implements KeyValueStore {
  isReady = true;
  data = new Map<string, string>();
  async get(key: string) {
    return this.data.get(key) ?? null;
  }
  async set(key: string, value: string) {
    this.data.set(key, value);
    return true;
  }
  async del(...keys: string[]) {
    let n = 0;
    for (const k of keys) if (this.data.delete(k)) n++;
    return n;
  }
  async incr(key: string) {
    const v = Number(this.data.get(key) ?? 0) + 1;
    this.data.set(key, String(v));
    return v;
  }
  async exists(key: string) {
    return this.data.has(key);
  }
}
