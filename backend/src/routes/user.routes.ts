import { RequestHandler, Router } from 'express';
import { asyncHandler } from '../common/utils/async-handler';
import { updateProfileSchema } from '../modules/users/dto/user.dto';
import { UserController } from '../modules/users/controllers/user.controller';
import { validate } from '../middleware/validation.middleware';

export function createUserRoutes(controller: UserController, authenticate: RequestHandler): Router {
  const router = Router();
  router.use(authenticate);
  router.get('/me', asyncHandler(controller.getMe));
  router.patch('/me', validate({ body: updateProfileSchema }), asyncHandler(controller.updateMe));
  return router;
}
