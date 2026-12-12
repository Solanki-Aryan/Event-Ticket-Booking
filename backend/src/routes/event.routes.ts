import { RequestHandler, Router } from 'express';
import { asyncHandler } from '../common/utils/async-handler';
import { authorize } from '../middleware/authorization.middleware';
import { validate } from '../middleware/validation.middleware';
import { EventController } from '../modules/events/controllers/event.controller';
import {
  addSeatsSchema,
  createEventSchema,
  eventSearchSchema,
  idParamSchema,
  updateEventSchema,
} from '../modules/events/dto/event.dto';

export function createEventRoutes(
  controller: EventController,
  authenticate: RequestHandler,
): Router {
  const router = Router();
  const adminOnly = authorize('ADMIN');
  router.use(authenticate);

  router.post(
    '/',
    adminOnly,
    validate({ body: createEventSchema }),
    asyncHandler(controller.create),
  );
  router.get('/', validate({ query: eventSearchSchema }), asyncHandler(controller.list));
  // "/search" must be registered before "/:id" so it is not captured as an id.
  router.get('/search', validate({ query: eventSearchSchema }), asyncHandler(controller.list));
  router.get('/:id', validate({ params: idParamSchema }), asyncHandler(controller.getById));
  router.put(
    '/:id',
    adminOnly,
    validate({ params: idParamSchema, body: updateEventSchema }),
    asyncHandler(controller.update),
  );
  router.delete(
    '/:id',
    adminOnly,
    validate({ params: idParamSchema }),
    asyncHandler(controller.remove),
  );
  router.post(
    '/:id/add-seats',
    adminOnly,
    validate({ params: idParamSchema, body: addSeatsSchema }),
    asyncHandler(controller.addSeats),
  );
  return router;
}
