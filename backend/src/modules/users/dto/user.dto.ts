import { z } from 'zod';

const name = z.string().trim().min(1, 'is required').max(100);

export const passwordSchema = z
  .string()
  .min(8, 'must be at least 8 characters')
  .max(72, 'must be at most 72 characters')
  .regex(/[A-Za-z]/, 'must contain a letter')
  .regex(/\d/, 'must contain a digit');

export const registerSchema = z.object({
  firstName: name,
  lastName: name,
  email: z.string().trim().toLowerCase().email().max(255),
  password: passwordSchema,
});
export type RegisterDto = z.infer<typeof registerSchema>;

export const updateProfileSchema = z
  .object({ firstName: name.optional(), lastName: name.optional() })
  .refine((value) => value.firstName !== undefined || value.lastName !== undefined, {
    message: 'Provide at least one field to update',
  });
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
