import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

// Schema de criação: id é gerado pelo banco.
export const createProductImageSchema = z.object({
  productId: z
    .string({ error: 'productId é obrigatório' })
    .min(1, 'productId é obrigatório'),
  url: z
    .string({ error: 'url é obrigatória' })
    .trim()
    .min(1, 'url não pode ser vazia'),
  alt: z.string().nullable().optional(),
  order: z.coerce
    .number({ error: 'order deve ser um número' })
    .int('order deve ser um inteiro')
    .optional(),
});

// Atualização parcial: todos os campos opcionais.
export const updateProductImageSchema = createProductImageSchema.partial();

// Filtros da listagem.
export const listProductImagesQuerySchema = z
  .object({
    productId: z.string().min(1, 'productId inválido').optional(),
  })
  .extend(paginationQuerySchema.shape);

export type CreateProductImageDto = z.infer<typeof createProductImageSchema>;
export type UpdateProductImageDto = z.infer<typeof updateProductImageSchema>;
export type ListProductImagesQuery = z.infer<
  typeof listProductImagesQuerySchema
>;
