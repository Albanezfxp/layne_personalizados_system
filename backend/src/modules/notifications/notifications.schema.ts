import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

export const notificationChannelSchema = z.enum(['EMAIL'], {
  error: 'Canal inválido.',
});
export const notificationTypeSchema = z.enum(
  ['PEDIDO_CONFIRMADO', 'STATUS_ALTERADO', 'ARTE_PARA_APROVAR'],
  { error: 'Tipo de notificação inválido.' },
);
export const notificationStatusSchema = z.enum(
  ['PENDENTE', 'ENVIADO', 'FALHOU'],
  {
    error: 'Status de notificação inválido.',
  },
);

// Criação: id e createdAt são gerenciados pelo banco.
export const createNotificationSchema = z.object({
  orderId: z
    .string({ error: 'O pedido é obrigatório.' })
    .min(1, 'O pedido é obrigatório.'),
  channel: notificationChannelSchema.optional(),
  type: notificationTypeSchema,
  recipient: z
    .string({ error: 'O destinatário é obrigatório.' })
    .email('E-mail do destinatário inválido.'),
  dedupeKey: z
    .string({ error: 'A chave de deduplicação é obrigatória.' })
    .min(1, 'A chave de deduplicação é obrigatória.'),
  toStatus: z
    .enum(['RECEBIDO', 'AGUARDANDO_APROVACAO', 'EM_PRODUCAO', 'PRONTO', 'ENTREGUE'], {
      error: 'Status do pedido inválido.',
    })
    .nullable()
    .optional(),
  status: notificationStatusSchema.optional(),
  error: z.string({ error: 'Erro inválido.' }).nullable().optional(),
  sentAt: z.coerce
    .date({ error: 'Data de envio inválida.' })
    .nullable()
    .optional(),
});

export const updateNotificationSchema = createNotificationSchema.partial();

export const listNotificationsQuerySchema = z
  .object({
    orderId: z.string().min(1).optional(),
    status: notificationStatusSchema.optional(),
    type: notificationTypeSchema.optional(),
  })
  .extend(paginationQuerySchema.shape);

export const markFailedSchema = z.object({
  error: z
    .string({ error: 'A mensagem de erro é obrigatória.' })
    .min(1, 'A mensagem de erro é obrigatória.'),
});

export const idParamSchema = z.string().min(1, 'ID inválido.');

export type CreateNotificationDto = z.infer<typeof createNotificationSchema>;
export type UpdateNotificationDto = z.infer<typeof updateNotificationSchema>;
export type ListNotificationsQuery = z.infer<
  typeof listNotificationsQuerySchema
>;
export type MarkFailedDto = z.infer<typeof markFailedSchema>;
