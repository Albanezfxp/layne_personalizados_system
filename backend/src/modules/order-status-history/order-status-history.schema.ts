import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

export const orderStatusSchema = z.enum(
  ['RECEBIDO', 'AGUARDANDO_APROVACAO', 'EM_PRODUCAO', 'PRONTO', 'ENTREGUE'],
  { error: 'Status inválido.' },
);

// Criação manual de um registro de histórico (id e createdAt são gerados pelo banco)
export const createOrderStatusHistorySchema = z.object({
  orderId: z
    .string({ error: 'orderId é obrigatório.' })
    .min(1, 'orderId é obrigatório.'),
  fromStatus: orderStatusSchema.nullish(),
  toStatus: orderStatusSchema,
  changedBy: z.string({ error: 'changedBy deve ser texto.' }).min(1).nullish(),
});

export const listOrderStatusHistoryQuerySchema = z
  .object({
    orderId: z.string().min(1).optional(),
  })
  .extend(paginationQuerySchema.shape);

export type CreateOrderStatusHistoryDto = z.infer<
  typeof createOrderStatusHistorySchema
>;
export type ListOrderStatusHistoryQuery = z.infer<
  typeof listOrderStatusHistoryQuerySchema
>;
