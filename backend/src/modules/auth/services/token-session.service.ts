import { KeyValueStore } from '../../../common/interfaces/key-value-store';
import { SessionRevocationChecker } from '../../../middleware/authentication.middleware';

export interface SessionMetadata {
  userId: string;
  currentTokenId: string;
  createdAt: string;
}

/**
 * Redis-backed session state for refresh-token families.
 *  - auth:session:{sid}  -> active session metadata (TTL = refresh lifetime)
 *  - auth:revoked:{sid}  -> revocation marker so already-issued access tokens die immediately
 * PostgreSQL stays authoritative: if Redis is unavailable these calls degrade to no-ops.
 */
export class TokenSessionService implements SessionRevocationChecker {
  constructor(private readonly store: KeyValueStore) {}

  async start(sessionId: string, metadata: SessionMetadata, ttlSeconds: number): Promise<void> {
    await this.store.set(this.sessionKey(sessionId), JSON.stringify(metadata), ttlSeconds);
  }

  async get(sessionId: string): Promise<SessionMetadata | null> {
    const raw = await this.store.get(this.sessionKey(sessionId));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as SessionMetadata;
    } catch {
      return null;
    }
  }

  async rotate(sessionId: string, currentTokenId: string, ttlSeconds: number): Promise<void> {
    const existing = await this.get(sessionId);
    if (!existing) return;
    await this.store.set(
      this.sessionKey(sessionId),
      JSON.stringify({ ...existing, currentTokenId }),
      ttlSeconds,
    );
  }

  async revoke(sessionId: string, accessTtlSeconds: number): Promise<void> {
    await this.store.del(this.sessionKey(sessionId));
    await this.store.set(this.revokedKey(sessionId), '1', accessTtlSeconds + 60);
  }

  isSessionRevoked(sessionId: string): Promise<boolean> {
    return this.store.exists(this.revokedKey(sessionId));
  }

  private sessionKey(sessionId: string): string {
    return `auth:session:${sessionId}`;
  }
  private revokedKey(sessionId: string): string {
    return `auth:revoked:${sessionId}`;
  }
}
