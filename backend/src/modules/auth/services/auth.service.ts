import { randomUUID } from 'crypto';
import { ForbiddenError, UnauthorizedError } from '../../../common/exceptions/app-error';
import { sha256Hex } from '../../../common/utils/hash';
import { Logger } from '../../../common/utils/logger';
import { PasswordHasher } from '../../../infrastructure/security/password-hasher';
import { TokenService } from '../../../infrastructure/security/token.service';
import { UserService } from '../../users/services/user.service';
import { PublicUser, UserEntity, toPublicUser } from '../../users/entities/user.entity';
import { LoginDto, RegisterDto } from '../dto/auth.dto';
import { AuthResult, RefreshTokenRepository } from '../interfaces/auth.interfaces';
import { TokenSessionService } from './token-session.service';

export class AuthService {
  private dummyHash: Promise<string> | null = null;

  constructor(
    private readonly users: UserService,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly tokens: TokenService,
    private readonly hasher: PasswordHasher,
    private readonly sessions: TokenSessionService,
    private readonly logger: Logger,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  register(dto: RegisterDto): Promise<PublicUser> {
    return this.users.createUser(dto, 'USER');
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.users.findByEmail(dto.email);
    // Always run a bcrypt comparison so response time does not reveal whether the e-mail exists.
    const hash = user ? user.password : await this.getDummyHash();
    const passwordOk = await this.hasher.compare(dto.password, hash);
    if (!user || !passwordOk) {
      throw new UnauthorizedError('Invalid e-mail or password', 'INVALID_CREDENTIALS');
    }
    if (!user.isActive) throw new ForbiddenError('This account is disabled', 'ACCOUNT_DISABLED');

    return this.startSession(user);
  }

  async refresh(rawToken: string | undefined): Promise<AuthResult> {
    if (!rawToken) {
      throw new UnauthorizedError('Refresh token is missing', 'INVALID_REFRESH_TOKEN');
    }
    const claims = this.tokens.verifyRefreshToken(rawToken);
    const record = await this.refreshTokens.findById(claims.jti);
    if (
      !record ||
      record.userId !== claims.sub ||
      record.sessionId !== claims.sid ||
      record.tokenHash !== sha256Hex(rawToken)
    ) {
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }

    // A rotated/revoked token presented again means it was stolen (or the client is buggy):
    // kill the whole session family.
    if (record.revokedAt) return this.rejectReuse(claims.sid, claims.sub);
    if (record.expiresAt <= this.clock()) {
      throw new UnauthorizedError('Refresh token has expired', 'REFRESH_TOKEN_EXPIRED');
    }
    if (await this.sessions.isSessionRevoked(claims.sid)) {
      throw new UnauthorizedError('Session has been revoked', 'SESSION_REVOKED');
    }
    const cached = await this.sessions.get(claims.sid);
    if (cached && cached.currentTokenId !== record.id) {
      return this.rejectReuse(claims.sid, claims.sub);
    }

    const user = await this.users.findById(claims.sub);
    if (!user || !user.isActive) {
      await this.revokeSession(claims.sid);
      throw new ForbiddenError('This account is disabled', 'ACCOUNT_DISABLED');
    }

    const next = this.buildRefreshToken(user.id, claims.sid);
    const rotated = await this.refreshTokens.rotate(record.id, next.record, this.clock());
    if (!rotated) return this.rejectReuse(claims.sid, claims.sub); // lost a concurrent-refresh race

    await this.sessions.rotate(claims.sid, next.record.id, this.tokens.refreshTtlSeconds);
    return this.buildResult(user, claims.sid, next.token, next.record.expiresAt);
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    try {
      const claims = this.tokens.verifyRefreshToken(rawToken);
      await this.revokeSession(claims.sid);
    } catch {
      // Invalid/expired token: nothing to revoke. Logout stays idempotent.
    }
  }

  private async startSession(user: UserEntity): Promise<AuthResult> {
    const sessionId = randomUUID();
    const next = this.buildRefreshToken(user.id, sessionId);
    await this.refreshTokens.create(next.record);
    await this.sessions.start(
      sessionId,
      { userId: user.id, currentTokenId: next.record.id, createdAt: this.clock().toISOString() },
      this.tokens.refreshTtlSeconds,
    );
    return this.buildResult(user, sessionId, next.token, next.record.expiresAt);
  }

  private buildRefreshToken(userId: string, sessionId: string) {
    const id = randomUUID();
    const { token, expiresAt } = this.tokens.signRefreshToken({
      sub: userId,
      sid: sessionId,
      jti: id,
    });
    return { token, record: { id, userId, sessionId, tokenHash: sha256Hex(token), expiresAt } };
  }

  private buildResult(
    user: UserEntity,
    sessionId: string,
    refreshToken: string,
    refreshExpiresAt: Date,
  ): AuthResult {
    return {
      accessToken: this.tokens.signAccessToken({ sub: user.id, role: user.role, sid: sessionId }),
      accessExpiresInSeconds: this.tokens.accessTtlSeconds,
      refreshToken,
      refreshExpiresAt,
      user: toPublicUser(user),
    };
  }

  private async rejectReuse(sessionId: string, userId: string): Promise<never> {
    this.logger.warn('Refresh token reuse detected; revoking session', { sessionId, userId });
    await this.revokeSession(sessionId);
    throw new UnauthorizedError(
      'Refresh token reuse detected. Please sign in again.',
      'TOKEN_REUSE_DETECTED',
    );
  }

  private async revokeSession(sessionId: string): Promise<void> {
    await this.refreshTokens.revokeSession(sessionId, this.clock());
    await this.sessions.revoke(sessionId, this.tokens.accessTtlSeconds);
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.hasher.hash(randomUUID());
    return this.dummyHash;
  }
}
