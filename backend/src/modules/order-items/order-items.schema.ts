import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

// Decimal aceita número ou string numérica (ex.: 12.5 ou "12.50").
const decimal = (campo: string) =>
  z.union(
    [
      z
        .number({ error: `${campo} deve ser um número` })
        .nonnegative(`${campo} não pode ser negativo`),
      z
        .string({ error: `${campo} deve ser um número` })
        .regex(
          /^\d+(\.\d{1,2})?$/,
          `${campo} deve ser um valor numérico válido (ex.: "12.50")`,
        ),
    ],
    { error: `${campo} deve ser um número ou string numérica` },
  );

export const createOrderItemSchema = z.object({
  orderId: z
    .string({ error: 'orderId é obrigatório' })
    .min(1, 'orderId é obrigatório'),
  variantId: z.string().min(1, 'variantId inválido').nullish(),
  productName: z
    .string({ error: 'productName é obrigatório' })
    .min(1, 'productName é obrigatório'),
  variantName: z.string().nullish(),
  unitPrice: decimal('unitPrice'),
  quantity: z
    .number({ error: 'quantity deve ser um número inteiro' })
    .int('quantity deve ser um número inteiro')
    .min(1, 'quantity deve ser no mínimo 1'),
  // Opcional: se omitido, o service calcula unitPrice * quantity.
  totalPrice: decimal('totalPrice').optional(),
});

export const updateOrderItemSchema = createOrderItemSchema.partial();

export const listOrderItemsQuerySchema = z
  .object({
    orderId: z.string().min(1).optional(),
    variantId: z.string().min(1).optional(),
  })
  .extend(paginationQuerySchema.shape);

export type CreateOrderItemInput = z.infer<typeof createOrderItemSchema>;
export type UpdateOrderItemInput = z.infer<typeof updateOrderItemSchema>;
export type ListOrderItemsQuery = z.infer<typeof listOrderItemsQuerySchema>;
