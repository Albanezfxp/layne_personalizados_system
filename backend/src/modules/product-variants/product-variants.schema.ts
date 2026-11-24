import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

// Decimal aceita número ou string numérica (ex.: 19.9 ou "19.90")
const decimalSchema = z
  .union(
    [
      z.number({ error: 'Preço inválido' }),
      z
        .string({ error: 'Preço inválido' })
        .trim()
        .regex(/^\d+(\.\d{1,2})?$/, 'Preço inválido'),
    ],
    { error: 'Preço inválido' },
  )
  .refine((v) => Number(v) >= 0, 'O preço não pode ser negativo');

const stockSchema = z
  .number({ error: 'Estoque inválido' })
  .int('O estoque deve ser inteiro')
  .min(0, 'O estoque não pode ser negativo');

const productIdSchema = z
  .string({ error: 'productId é obrigatório' })
  .min(1, 'productId é obrigatório');

const colorIdSchema = z.string().trim().min(1, 'Cor inválida').nullish();
const sizeSchema = z.string().trim().min(1, 'Tamanho inválido').nullish();

export const createProductVariantSchema = z.object({
  productId: productIdSchema,
  colorId: colorIdSchema,
  size: sizeSchema,
  price: decimalSchema.nullish(),
  stock: stockSchema.default(0),
  active: z.boolean({ error: 'Valor de "active" inválido' }).default(true),
});

// Update = partial do create (sem defaults, para não sobrescrever campos omitidos)
export const updateProductVariantSchema = z
  .object({
    productId: productIdSchema,
    colorId: colorIdSchema,
    size: sizeSchema,
    price: decimalSchema.nullish(),
    stock: stockSchema,
    active: z.boolean({ error: 'Valor de "active" inválido' }),
  })
  .partial();

export const adjustStockSchema = z.object({
  delta: z
    .number({ error: 'delta deve ser um número' })
    .int('delta deve ser inteiro')
    .refine((v) => v !== 0, 'delta não pode ser zero'),
});

export const listProductVariantsQuerySchema = z
  .object({
    productId: z.string().min(1).optional(),
  })
  .extend(paginationQuerySchema.shape);

export const idParamSchema = z.string().min(1, 'id inválido');

export type CreateProductVariantDto = z.infer<
  typeof createProductVariantSchema
>;
export type UpdateProductVariantDto = z.infer<
  typeof updateProductVariantSchema
>;
export type AdjustStockDto = z.infer<typeof adjustStockSchema>;
export type ListProductVariantsQuery = z.infer<
  typeof listProductVariantsQuerySchema
>;
