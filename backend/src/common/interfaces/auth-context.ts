import { Response } from 'express';
import { Role } from '../enums';
import { UnauthorizedError } from '../exceptions/app-error';

export interface AuthContext {
  userId: string;
  role: Role;
  sessionId: string;
}

export function setAuth(res: Response, auth: AuthContext): void {
  res.locals.auth = auth;
}

export function getAuth(res: Response): AuthContext {
  const auth = res.locals.auth as AuthContext | undefined;
  if (!auth) throw new UnauthorizedError();
  return auth;
}
