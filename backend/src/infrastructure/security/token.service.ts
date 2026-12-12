import jwt, { JwtPayload, TokenExpiredError } from 'jsonwebtoken';
import { Role } from '../../common/enums';
import { UnauthorizedError } from '../../common/exceptions/app-error';

export interface TokenServiceOptions {
  accessSecret: string;
  refreshSecret: string;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
  issuer: string;
  audience: string;
}

export interface AccessClaims {
  sub: string;
  role: Role;
  sid: string;
}

export interface RefreshClaims {
  sub: string;
  sid: string;
  /** Primary key of the RefreshToken row this JWT corresponds to. */
  jti: string;
}

const ALGORITHM = 'HS256' as const;

export class TokenService {
  constructor(private readonly options: TokenServiceOptions) {}

  get refreshTtlSeconds(): number {
    return this.options.refreshTtlSeconds;
  }
  get accessTtlSeconds(): number {
    return this.options.accessTtlSeconds;
  }

  signAccessToken(claims: AccessClaims): string {
    return jwt.sign(
      { role: claims.role, sid: claims.sid, typ: 'access' },
      this.options.accessSecret,
      {
        algorithm: ALGORITHM,
        subject: claims.sub,
        expiresIn: this.options.accessTtlSeconds,
        issuer: this.options.issuer,
        audience: this.options.audience,
      },
    );
  }

  signRefreshToken(claims: RefreshClaims): { token: string; expiresAt: Date } {
    const token = jwt.sign({ sid: claims.sid, typ: 'refresh' }, this.options.refreshSecret, {
      algorithm: ALGORITHM,
      subject: claims.sub,
      jwtid: claims.jti,
      expiresIn: this.options.refreshTtlSeconds,
      issuer: this.options.issuer,
      audience: this.options.audience,
    });
    const decoded = jwt.decode(token) as JwtPayload;
    return { token, expiresAt: new Date((decoded.exp as number) * 1000) };
  }

  verifyAccessToken(token: string): AccessClaims {
    const payload = this.verify(token, this.options.accessSecret, 'access');
    const role = payload.role as Role | undefined;
    if (!payload.sub || !payload.sid || (role !== 'USER' && role !== 'ADMIN')) {
      throw new UnauthorizedError('Invalid access token', 'INVALID_TOKEN');
    }
    return { sub: payload.sub, role, sid: String(payload.sid) };
  }

  verifyRefreshToken(token: string): RefreshClaims {
    const payload = this.verify(token, this.options.refreshSecret, 'refresh');
    if (!payload.sub || !payload.sid || !payload.jti) {
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }
    return { sub: payload.sub, sid: String(payload.sid), jti: payload.jti };
  }

  private verify(token: string, secret: string, type: 'access' | 'refresh'): JwtPayload {
    const invalidCode = type === 'access' ? 'INVALID_TOKEN' : 'INVALID_REFRESH_TOKEN';
    try {
      const payload = jwt.verify(token, secret, {
        algorithms: [ALGORITHM],
        issuer: this.options.issuer,
        audience: this.options.audience,
      });
      if (typeof payload === 'string' || payload.typ !== type) {
        throw new UnauthorizedError('Invalid token', invalidCode);
      }
      return payload;
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      if (error instanceof TokenExpiredError) {
        throw new UnauthorizedError(
          'Token has expired',
          type === 'access' ? 'TOKEN_EXPIRED' : 'REFRESH_TOKEN_EXPIRED',
        );
      }
      throw new UnauthorizedError('Invalid token', invalidCode);
    }
  }
}
