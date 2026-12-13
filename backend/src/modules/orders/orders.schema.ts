import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

// Enums espelhando o schema do Prisma.
export const orderStatusEnum = z.enum(
  ['RECEBIDO', 'EM_PRODUCAO', 'PRONTO', 'ENTREGUE'],
  { error: 'Status do pedido inválido.' },
);
export const paymentStatusEnum = z.enum(
  ['PENDENTE', 'PAGO', 'FALHOU', 'EXPIRADO', 'REEMBOLSADO'],
  { error: 'Status de pagamento inválido.' },
);
export const deliveryTypeEnum = z.enum(['RETIRADA', 'ENTREGA'], {
  error: 'Tipo de entrega inválido.',
});

// Decimal: aceita número ou string numérica (>= 0). Saída sempre string (sem perda de precisão).
const decimal = (campo: string) =>
  z
    .union([
      z
        .number({ error: `${campo} deve ser um número.` })
        .finite(`${campo} inválido.`),
      z
        .string()
        .trim()
        .regex(/^\d+(\.\d+)?$/, `${campo} deve ser um número válido.`),
    ])
    .transform((v) => String(v))
    .refine((v) => Number(v) >= 0, `${campo} não pode ser negativo.`);

const textoOpcional = z.string().trim().min(1).nullable().optional();

// Campos base (sem refinamentos, para permitir .partial()).
export const orderBase = z.object({
  customerId: z
    .string({ error: 'Cliente é obrigatório.' })
    .min(1, 'Cliente é obrigatório.'),
  status: orderStatusEnum.optional(),
  paymentStatus: paymentStatusEnum.optional(),
  subtotal: decimal('Subtotal'),
  shippingFee: decimal('Taxa de entrega').optional(),
  total: decimal('Total').optional(),
  deliveryType: deliveryTypeEnum,
  shippingZoneId: z.string().min(1).nullable().optional(),
  addressZip: textoOpcional,
  addressStreet: textoOpcional,
  addressNumber: textoOpcional,
  addressComplement: textoOpcional,
  addressNeighborhood: textoOpcional,
  addressCity: textoOpcional,
  addressState: textoOpcional,
  notes: z.string().nullable().optional(),
});

// Campos de endereço obrigatórios quando deliveryType = ENTREGA (complemento é opcional).
export const camposEnderecoObrigatorios = [
  'addressZip',
  'addressStreet',
  'addressNumber',
  'addressNeighborhood',
  'addressCity',
  'addressState',
] as const;

// Criação pública: status e paymentStatus nunca vêm do cliente.
export const createOrderSchema = orderBase
  .omit({ status: true, paymentStatus: true })
  .superRefine((data, ctx) => {
    if (data.deliveryType !== 'ENTREGA') return;
    for (const campo of camposEnderecoObrigatorios) {
      if (!data[campo]) {
        ctx.addIssue({
          code: 'custom',
          path: [campo],
          message: 'Endereço é obrigatório para pedidos com entrega.',
        });
      }
    }
  });
export type CreateOrderDto = z.infer<typeof createOrderSchema>;

// Update = parcial do create. `status` muda apenas por PATCH :id/status (gera histórico).
// A exigência de endereço na entrega é validada no service, sobre o registro mesclado.
export const updateOrderSchema = orderBase.omit({ status: true }).partial();
export type UpdateOrderDto = z.infer<typeof updateOrderSchema>;

export const updateOrderStatusSchema = z.object({
  status: orderStatusEnum,
  changedBy: z.string().trim().min(1).max(120).optional(),
  /** Aba do painel que pediu a mudança: volta no aviso para ela ignorar. Não é gravado. */
  origem: z.string().min(1).max(64).optional(),
});
export type UpdateOrderStatusDto = z.infer<typeof updateOrderStatusSchema>;

export const listOrdersQuerySchema = z
  .object({
    status: orderStatusEnum.optional(),
    paymentStatus: paymentStatusEnum.optional(),
    customerId: z.string().min(1).optional(),
    deliveryType: deliveryTypeEnum.optional(),
  })
  .extend(paginationQuerySchema.shape);
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
