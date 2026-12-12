import { z } from 'zod';

export { registerSchema, RegisterDto } from '../../users/dto/user.dto';

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, 'is required').max(200),
});
export type LoginDto = z.infer<typeof loginSchema>;
