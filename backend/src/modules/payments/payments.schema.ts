import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

const metodos = ['PIX', 'CREDITO', 'DEBITO', 'Á_VISTA'] as const;
const statusPagamento = [
  'PENDENTE',
  'PAGO',
  'FALHOU',
  'EXPIRADO',
  'REEMBOLSADO',
] as const;

// Decimal: aceita número ou string numérica
const decimal = z
  .union([
    z.number(),
    z
      .string()
      .trim()
      .regex(/^\d+(\.\d+)?$/, 'Valor numérico inválido'),
  ])
  .transform((v) => String(v));

const valorPositivo = decimal.refine(
  (v) => Number(v) > 0,
  'O valor deve ser maior que zero',
);

export const createPaymentSchema = z.object({
  orderId: z
    .string({ error: 'O pedido é obrigatório' })
    .min(1, 'O pedido é obrigatório'),
  gateway: z.string().min(1, 'Gateway inválido').optional(),
  externalId: z.string().min(1, 'Id do gateway inválido').nullish(),
  method: z.enum(metodos, { error: 'Método de pagamento inválido' }),
  status: z
    .enum(statusPagamento, { error: 'Status de pagamento inválido' })
    .optional(),
  amount: valorPositivo,
  pixCode: z.string().nullish(),
  pixExpiresAt: z.coerce
    .date({ error: 'Data de expiração do Pix inválida' })
    .nullish(),
});

// No PATCH também são aceitos webhookPayload e paidAt
export const updatePaymentSchema = createPaymentSchema.partial().extend({
  webhookPayload: z.json().nullish(),
  paidAt: z.coerce.date({ error: 'Data de pagamento inválida' }).nullish(),
});

export const listPaymentsQuerySchema = z
  .object({
    orderId: z.string().min(1).optional(),
    status: z
      .enum(statusPagamento, { error: 'Status de pagamento inválido' })
      .optional(),
    method: z
      .enum(metodos, { error: 'Método de pagamento inválido' })
      .optional(),
  })
  .extend(paginationQuerySchema.shape);

export type CreatePaymentDto = z.infer<typeof createPaymentSchema>;
export type UpdatePaymentDto = z.infer<typeof updatePaymentSchema>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
