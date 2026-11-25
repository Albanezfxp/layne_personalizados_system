import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().min(1),
  senha: z.string().min(1),
  manter: z.boolean().optional(),
});

export type LoginDto = z.infer<typeof loginSchema>;
