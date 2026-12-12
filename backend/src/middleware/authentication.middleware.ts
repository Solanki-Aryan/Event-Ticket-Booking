import { NextFunction, Request, RequestHandler, Response } from 'express';
import { UnauthorizedError } from '../common/exceptions/app-error';
import { setAuth } from '../common/interfaces/auth-context';
import { TokenService } from '../infrastructure/security/token.service';

export interface SessionRevocationChecker {
  isSessionRevoked(sessionId: string): Promise<boolean>;
}

export function createAuthenticationMiddleware(
  tokens: TokenService,
  sessions: SessionRevocationChecker,
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    (async () => {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        throw new UnauthorizedError('Missing or malformed Authorization header');
      }
      const claims = tokens.verifyAccessToken(header.slice('Bearer '.length).trim());
      if (await sessions.isSessionRevoked(claims.sid)) {
        throw new UnauthorizedError('Session has been revoked', 'SESSION_REVOKED');
      }
      setAuth(res, { userId: claims.sub, role: claims.role, sessionId: claims.sid });
      next();
    })().catch(next);
  };
}
