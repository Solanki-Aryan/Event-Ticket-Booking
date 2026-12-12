import { PublicUser } from '../../users/entities/user.entity';

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  sessionId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface NewRefreshToken {
  id: string;
  userId: string;
  sessionId: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface RefreshTokenRepository {
  create(data: NewRefreshToken): Promise<RefreshTokenRecord>;
  findById(id: string): Promise<RefreshTokenRecord | null>;
  /**
   * Atomically revokes `previousId` (only if it is still active) and stores `next`.
   * Returns false when `previousId` was already revoked (i.e. a concurrent/replayed refresh).
   */
  rotate(previousId: string, next: NewRefreshToken, now: Date): Promise<boolean>;
  /** Revokes every still-active token of a session ("token family"). */
  revokeSession(sessionId: string, now: Date): Promise<number>;
}

export interface AuthResult {
  accessToken: string;
  accessExpiresInSeconds: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: PublicUser;
}
