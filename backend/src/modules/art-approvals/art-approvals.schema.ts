import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

export const artApprovalStatusSchema = z.enum(
  ['PENDENTE', 'APROVADA', 'AJUSTE_SOLICITADO'],
  {
    error: 'Status inválido. Use PENDENTE, APROVADA ou AJUSTE_SOLICITADO.',
  },
);

// Criação (Layne envia a prova): o status nasce PENDENTE no banco.
export const createArtApprovalSchema = z.object({
  customizationId: z
    .string({ error: 'O campo customizationId é obrigatório.' })
    .min(1, 'O campo customizationId é obrigatório.'),
  adminMessage: z
    .string({ error: 'A mensagem deve ser um texto.' })
    .trim()
    .max(2000, 'A mensagem deve ter no máximo 2000 caracteres.')
    .nullish(),
});

export const updateArtApprovalSchema = createArtApprovalSchema.partial();

// Resposta do cliente à prova.
export const respondArtApprovalSchema = z
  .object({
    status: z.enum(['APROVADA', 'AJUSTE_SOLICITADO'], {
      error: 'O status deve ser APROVADA ou AJUSTE_SOLICITADO.',
    }),
    customerComment: z
      .string({ error: 'O comentário deve ser um texto.' })
      .trim()
      .max(2000, 'O comentário deve ter no máximo 2000 caracteres.')
      .nullish(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'AJUSTE_SOLICITADO' && !data.customerComment) {
      ctx.addIssue({
        code: 'custom',
        path: ['customerComment'],
        message: 'Informe o comentário com o ajuste desejado.',
      });
    }
  });

export const listArtApprovalsQuerySchema = z
  .object({
    customizationId: z.string().min(1).optional(),
    status: artApprovalStatusSchema.optional(),
  })
  .extend(paginationQuerySchema.shape);

export const idParamSchema = z.string().min(1, 'ID inválido.');

export type CreateArtApprovalDto = z.infer<typeof createArtApprovalSchema>;
export type UpdateArtApprovalDto = z.infer<typeof updateArtApprovalSchema>;
export type RespondArtApprovalDto = z.infer<typeof respondArtApprovalSchema>;
export type ListArtApprovalsQuery = z.infer<typeof listArtApprovalsQuerySchema>;
