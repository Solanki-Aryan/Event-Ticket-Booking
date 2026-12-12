import { RequestHandler, Router } from 'express';
import { asyncHandler } from '../common/utils/async-handler';
import { validate } from '../middleware/validation.middleware';
import { BookingController } from '../modules/bookings/controllers/booking.controller';
import { bookTicketsSchema, listBookingsSchema } from '../modules/bookings/dto/booking.dto';
import { idParamSchema } from '../modules/events/dto/event.dto';

/** Mounted at "/api" because booking endpoints live under both /events/:id and /bookings. */
export function createBookingRoutes(
  controller: BookingController,
  authenticate: RequestHandler,
): Router {
  const router = Router();
  router.post(
    '/events/:id/book',
    authenticate,
    validate({ params: idParamSchema, body: bookTicketsSchema }),
    asyncHandler(controller.book),
  );
  router.get(
    '/bookings/me',
    authenticate,
    validate({ query: listBookingsSchema }),
    asyncHandler(controller.listMine),
  );
  router.post(
    '/bookings/:id/cancel',
    authenticate,
    validate({ params: idParamSchema }),
    asyncHandler(controller.cancel),
  );
  return router;
}
