import { NextFunction, Request, RequestHandler, Response } from 'express';
import { Role } from '../common/enums';
import { ForbiddenError } from '../common/exceptions/app-error';
import { getAuth } from '../common/interfaces/auth-context';

/** Must run after the authentication middleware. */
export function authorize(...allowed: Role[]): RequestHandler {
  return (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { role } = getAuth(res);
      if (!allowed.includes(role)) throw new ForbiddenError();
      next();
    } catch (error) {
      next(error);
    }
  };
}
