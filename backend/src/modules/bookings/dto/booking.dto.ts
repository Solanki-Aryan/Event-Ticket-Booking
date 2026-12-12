import { z } from 'zod';
import { MAX_TICKETS_PER_BOOKING } from '../../../common/constants';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ required_error: 'is required', invalid_type_error: 'must be a number' })
    .int('must be a whole number')
    .min(1, 'must be at least 1')
    .max(MAX_TICKETS_PER_BOOKING, `must be at most ${MAX_TICKETS_PER_BOOKING} per booking`),
});
export type BookTicketsDto = z.infer<typeof bookTicketsSchema>;

export const bookingIdParamSchema = z.object({ id: z.string().uuid('must be a valid UUID') });

export const listBookingsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(['CONFIRMED', 'CANCELLED']).optional(),
});
export type ListBookingsDto = z.infer<typeof listBookingsSchema>;
