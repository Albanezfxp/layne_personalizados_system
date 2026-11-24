import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

const hexSchema = z
  .string({ error: 'A cor (hex) é obrigatória.' })
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Use o formato #RRGGBB.')
  .transform((v) => v.toUpperCase());

// O slug não entra no payload: é gerado a partir do nome na criação e nunca muda.
export const createColorSchema = z.object({
  name: z
    .string({ error: 'O nome é obrigatório.' })
    .trim()
    .min(1, 'O nome não pode ser vazio.')
    .max(60, 'O nome deve ter no máximo 60 caracteres.'),
  hex: hexSchema,
  translucent: z
    .boolean({ error: 'Valor inválido para "translucent".' })
    .optional(),
  order: z
    .number({ error: 'A ordem deve ser um número.' })
    .int('A ordem deve ser um número inteiro.')
    .optional(),
  active: z.boolean({ error: 'Valor inválido para "active".' }).optional(),
});

export const updateColorSchema = createColorSchema.partial();

export const listColorsQuerySchema = z
  .object({
    active: z
      .enum(['true', 'false'], { error: 'Use "true" ou "false".' })
      .transform((v) => v === 'true')
      .optional(),
  })
  .extend(paginationQuerySchema.shape);

export const colorIdSchema = z.string().min(1, 'O id da cor é obrigatório.');

export type CreateColorInput = z.infer<typeof createColorSchema>;
export type UpdateColorInput = z.infer<typeof updateColorSchema>;
export type ListColorsQuery = z.infer<typeof listColorsQuerySchema>;
