import { RequestHandler, Router } from 'express';
import { asyncHandler } from '../common/utils/async-handler';
import { AuthController } from '../modules/auth/controllers/auth.controller';
import { loginSchema, registerSchema } from '../modules/auth/dto/auth.dto';
import { validate } from '../middleware/validation.middleware';

export function createAuthRoutes(controller: AuthController, rateLimiter: RequestHandler): Router {
  const router = Router();
  router.post(
    '/register',
    rateLimiter,
    validate({ body: registerSchema }),
    asyncHandler(controller.register),
  );
  router.post(
    '/login',
    rateLimiter,
    validate({ body: loginSchema }),
    asyncHandler(controller.login),
  );
  router.post('/refresh', rateLimiter, asyncHandler(controller.refresh));
  router.post('/logout', asyncHandler(controller.logout));
  return router;
}
