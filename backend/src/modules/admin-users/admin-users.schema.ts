import { z } from 'zod';
import {
  paginationQuerySchema,
  type PaginationQuery,
} from '../../common/pagination/pagination.js';

// E-mail normalizado (trim + lowercase) antes da validação de formato.
const emailSchema = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
  z.email({ error: 'E-mail inválido' }),
);

export const createAdminUserSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: 'Senha é obrigatória' })
    .min(8, 'A senha deve ter no mínimo 8 caracteres'),
});

// Update = partial do create (email e/ou password).
export const updateAdminUserSchema = createAdminUserSchema.partial();

export const idParamSchema = z.string().min(1, 'ID inválido');

export type CreateAdminUserDto = z.infer<typeof createAdminUserSchema>;
export type UpdateAdminUserDto = z.infer<typeof updateAdminUserSchema>;

export const listAdminUsersQuerySchema = paginationQuerySchema;
export type ListAdminUsersQuery = PaginationQuery;
