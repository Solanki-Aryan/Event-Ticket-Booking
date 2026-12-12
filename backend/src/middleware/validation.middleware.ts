import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError, ZodTypeAny, z } from 'zod';
import { ValidationError } from '../common/exceptions/app-error';

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

interface Validated {
  body?: unknown;
  query?: unknown;
  params?: unknown;
}

/** Parses request parts with Zod; parsed (coerced/defaulted) values are exposed via getValidated(). */
export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated: Validated = {};
      if (schemas.params) validated.params = schemas.params.parse(req.params);
      if (schemas.query) validated.query = schemas.query.parse(req.query);
      if (schemas.body) validated.body = schemas.body.parse(req.body ?? {});
      res.locals.validated = validated;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(
          new ValidationError(
            'Validation failed',
            error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
          ),
        );
        return;
      }
      next(error);
    }
  };
}

export function getValidated<S extends ZodTypeAny>(
  res: Response,
  part: keyof ValidationSchemas,
  _schema?: S,
): z.infer<S> {
  const validated = res.locals.validated as Validated | undefined;
  return validated?.[part] as z.infer<S>;
}
