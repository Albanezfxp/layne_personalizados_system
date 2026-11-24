import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const CATEGORY_ACCENTS = [
  'AZUL',
  'VERDE',
  'ROXO',
  'AMARELO',
  'NEUTRO',
] as const;

export const createCategorySchema = z.object({
  name: z
    .string({ error: 'O nome é obrigatório.' })
    .trim()
    .min(1, 'O nome não pode ser vazio.')
    .max(120, 'O nome deve ter no máximo 120 caracteres.'),
  slug: z
    .string({ error: 'O slug é obrigatório.' })
    .trim()
    .min(1, 'O slug não pode ser vazio.')
    .max(140, 'O slug deve ter no máximo 140 caracteres.')
    .regex(
      slugRegex,
      'O slug deve conter apenas letras minúsculas, números e hífens.',
    ),
  order: z
    .number({ error: 'A ordem deve ser um número.' })
    .int('A ordem deve ser um número inteiro.')
    .optional(),
  accent: z
    .enum(CATEGORY_ACCENTS, {
      error: 'Acento inválido. Use AZUL, VERDE, ROXO, AMARELO ou NEUTRO.',
    })
    .optional(),
  parentId: z
    .uuid('O identificador da categoria pai é inválido.')
    .nullable()
    .optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export const listCategoriesQuerySchema = z
  .object({
    parentId: z.uuid('O parentId informado é inválido.').optional(),
    root: z
      .enum(['true', 'false'], {
        error: 'O parâmetro root deve ser "true" ou "false".',
      })
      .transform((v) => v === 'true')
      .optional(),
  })
  .extend(paginationQuerySchema.shape);

export const categoryIdSchema = z.uuid(
  'O identificador da categoria é inválido.',
);

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
