import { PrismaClient } from '../../../generated/prisma/client';
import {
  NewRefreshToken,
  RefreshTokenRecord,
  RefreshTokenRepository,
} from '../interfaces/auth.interfaces';

export class PrismaRefreshTokenRepository implements RefreshTokenRepository {
  constructor(private readonly prisma: PrismaClient) {}

  create(data: NewRefreshToken): Promise<RefreshTokenRecord> {
    return this.prisma.refreshToken.create({ data });
  }

  findById(id: string): Promise<RefreshTokenRecord | null> {
    return this.prisma.refreshToken.findUnique({ where: { id } });
  }

  rotate(previousId: string, next: NewRefreshToken, now: Date): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      // The "revokedAt IS NULL" guard makes concurrent rotations of the same token mutually exclusive.
      const revoked = await tx.refreshToken.updateMany({
        where: { id: previousId, revokedAt: null },
        data: { revokedAt: now },
      });
      if (revoked.count === 0) return false;
      await tx.refreshToken.create({ data: next });
      return true;
    });
  }

  async revokeSession(sessionId: string, now: Date): Promise<number> {
    const result = await this.prisma.refreshToken.updateMany({
      where: { sessionId, revokedAt: null },
      data: { revokedAt: now },
    });
    return result.count;
  }
}
