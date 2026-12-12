import { z } from 'zod';

const environmentSchema = z.object({
  VITE_API_URL: z.string().trim().min(1).default('/api'),
});

export const API_URL = environmentSchema.parse({
  VITE_API_URL: import.meta.env.VITE_API_URL,
}).VITE_API_URL;
