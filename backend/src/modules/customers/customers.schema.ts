import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

// E-mail: trim + minúsculas
const email = z
  .string({ error: 'E-mail é obrigatório' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'E-mail inválido' }));

// WhatsApp: mantém só dígitos (10 a 13)
const whatsapp = z
  .string({ error: 'WhatsApp é obrigatório' })
  .transform((v) => v.replace(/\D/g, ''))
  .pipe(
    z
      .string()
      .min(10, { error: 'WhatsApp deve ter no mínimo 10 dígitos' })
      .max(13, { error: 'WhatsApp deve ter no máximo 13 dígitos' }),
  );

export const createCustomerSchema = z.object({
  name: z
    .string({ error: 'Nome é obrigatório' })
    .trim()
    .min(2, { error: 'Nome deve ter no mínimo 2 caracteres' })
    .max(120, { error: 'Nome deve ter no máximo 120 caracteres' }),
  email,
  whatsapp,
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const listCustomersQuerySchema = z
  .object({
    q: z.string().trim().optional(),
  })
  .extend(paginationQuerySchema.shape);

export const customerIdSchema = z
  .string()
  .trim()
  .min(1, { error: 'ID inválido' });

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type ListCustomersQuery = z.infer<typeof listCustomersQuerySchema>;
