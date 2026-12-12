import { z } from 'zod';
import { MAX_SEATS_PER_ADD } from '../../../common/constants';
import { parseDateInput } from '../../../common/utils/dates';

const price = z
  .number({ invalid_type_error: 'must be a number' })
  .min(0, 'must not be negative')
  .max(99_999_999.99)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
    message: 'must have at most 2 decimal places',
  });

const isoDate = z
  .string()
  .refine((value) => parseDateInput(value) !== null, { message: 'must be a valid date' })
  .transform((value) => parseDateInput(value) as Date);

const imageUrl = z
  .string()
  .url()
  .max(2048)
  .refine((value) => /^https?:\/\//i.test(value), { message: 'must be an http(s) URL' });

const fields = {
  name: z.string().trim().min(1, 'is required').max(200),
  description: z.string().trim().min(1, 'is required').max(5000),
  venue: z.string().trim().min(1, 'is required').max(200),
  category: z.string().trim().min(1, 'is required').max(100),
  eventDate: isoDate,
  ticketPrice: price,
  totalSeats: z.number().int('must be a whole number').min(1).max(1_000_000),
};

export const createEventSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{3,50}$/, 'must be 3-50 letters, digits, "-" or "_"')
    .transform((value) => value.toUpperCase()),
  ...fields,
  imageUrl: imageUrl.nullish(),
});
export type CreateEventDto = z.infer<typeof createEventSchema>;

/** `.strict()` makes attempts to change the immutable eventCode a validation error. */
export const updateEventSchema = z
  .object({
    name: fields.name.optional(),
    description: fields.description.optional(),
    venue: fields.venue.optional(),
    category: fields.category.optional(),
    eventDate: fields.eventDate.optional(),
    ticketPrice: fields.ticketPrice.optional(),
    totalSeats: fields.totalSeats.optional(),
    imageUrl: imageUrl.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });
export type UpdateEventDto = z.infer<typeof updateEventSchema>;

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'must be a number' })
    .int('must be a whole number')
    .min(1)
    .max(MAX_SEATS_PER_ADD),
});
export type AddSeatsDto = z.infer<typeof addSeatsSchema>;

export const idParamSchema = z.object({ id: z.string().uuid('must be a valid UUID') });

const blankToUndefined = (value: unknown) => (value === '' ? undefined : value);
const optionalText = z.preprocess(blankToUndefined, z.string().trim().min(1).max(200).optional());
const optionalDate = (endOfDay: boolean) =>
  z.preprocess(
    blankToUndefined,
    z
      .string()
      .refine((value) => parseDateInput(value, endOfDay) !== null, {
        message: 'must be a valid date',
      })
      .transform((value) => parseDateInput(value, endOfDay) as Date)
      .optional(),
  );
const optionalPrice = z.preprocess(blankToUndefined, z.coerce.number().min(0).optional());

export const eventSearchSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    name: optionalText,
    venue: optionalText,
    category: optionalText,
    startDate: optionalDate(false),
    endDate: optionalDate(true),
    minPrice: optionalPrice,
    maxPrice: optionalPrice,
    sortBy: z.enum(['eventDate', 'ticketPrice', 'name', 'createdAt']).default('eventDate'),
    order: z.enum(['asc', 'desc']).default('asc'),
    includePast: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'minPrice must not exceed maxPrice',
    path: ['minPrice'],
  })
  .refine((q) => !q.startDate || !q.endDate || q.startDate <= q.endDate, {
    message: 'startDate must not be after endDate',
    path: ['startDate'],
  });
export type EventSearchDto = z.infer<typeof eventSearchSchema>;
