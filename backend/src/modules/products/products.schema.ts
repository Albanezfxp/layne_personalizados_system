import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

// Decimal aceita número ou string numérica (ex.: 49.9 ou "49.90").
const decimal = z
  .union([z.number(), z.string().trim().min(1)], {
    error: 'Valor numérico inválido',
  })
  .refine((v) => Number.isFinite(Number(v)), 'Valor numérico inválido')
  .refine((v) => Number(v) >= 0, 'O valor não pode ser negativo')
  .transform((v) => String(v));

// Converte "true"/"false" de query string em boolean.
const boolFromQuery = z
  .enum(['true', 'false'], { error: 'Use "true" ou "false"' })
  .transform((v) => v === 'true');

export const PRODUCT_HIGHLIGHTS = ['MAIS_VENDIDO', 'NOVO'] as const;

export const createProductSchema = z.object({
  name: z
    .string({ error: 'O nome é obrigatório' })
    .trim()
    .min(1, 'O nome é obrigatório')
    .max(200, 'O nome deve ter no máximo 200 caracteres'),
  slug: z
    .string()
    .trim()
    .min(1, 'O slug não pode ser vazio')
    .max(200, 'O slug deve ter no máximo 200 caracteres')
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'O slug deve conter apenas minúsculas, números e hífens',
    )
    .optional(),
  description: z.string().trim().nullish(),
  basePrice: decimal,
  active: z.boolean({ error: 'Valor inválido para "active"' }).optional(),
  isCustomizable: z
    .boolean({ error: 'Valor inválido para "isCustomizable"' })
    .optional(),
  // Silhueta SVG do front (TipoArte), ex.: "caneca", "copo-long", "capinha".
  artKey: z
    .string({ error: 'A silhueta (artKey) é obrigatória' })
    .trim()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'artKey deve conter apenas minúsculas, números e hífens',
    ),
  capacity: z.string().trim().min(1).max(40).nullish(),
  highlight: z
    .enum(PRODUCT_HIGHLIGHTS, { error: 'Use MAIS_VENDIDO ou NOVO' })
    .nullish(),
  variantLabel: z.string().trim().min(1).max(60).nullish(),
  position: z
    .number({ error: 'A posição deve ser um número' })
    .int('A posição deve ser um número inteiro')
    .min(0, 'A posição não pode ser negativa')
    .optional(),
  externalCode: z.string().trim().min(1).max(100).nullish(),
  categoryId: z
    .string({ error: 'A categoria é obrigatória' })
    .min(1, 'A categoria é obrigatória'),
});

// Atualização = criação parcial.
export const updateProductSchema = createProductSchema.partial();

export const listProductsQuerySchema = z
  .object({
    categoryId: z.string().min(1).optional(),
    active: boolFromQuery.optional(),
    isCustomizable: boolFromQuery.optional(),
    q: z.string().trim().min(1).optional(),
  })
  .extend(paginationQuerySchema.shape);

export const idParamSchema = z.string().min(1, 'ID inválido');
export const slugParamSchema = z.string().min(1, 'Slug inválido');

export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
