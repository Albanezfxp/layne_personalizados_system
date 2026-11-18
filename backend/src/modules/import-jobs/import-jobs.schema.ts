import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

export const importStatusSchema = z.enum(
  ['PROCESSANDO', 'CONCLUIDO', 'CONCLUIDO_COM_ERROS', 'FALHOU'],
  { error: 'Status inválido.' },
);

const contadorSchema = (campo: string) =>
  z
    .number({ error: `${campo} deve ser um número.` })
    .int(`${campo} deve ser um número inteiro.`)
    .min(0, `${campo} não pode ser negativo.`);

// Formato: [{ row: number, message: string }]
export const importErrorSchema = z.object({
  row: z
    .number({ error: 'A linha do erro deve ser um número.' })
    .int('A linha do erro deve ser um número inteiro.')
    .min(0, 'A linha do erro não pode ser negativa.'),
  message: z.string({ error: 'A mensagem do erro deve ser um texto.' }),
});

export const createImportJobSchema = z.object({
  fileName: z
    .string({ error: 'O nome do arquivo é obrigatório.' })
    .trim()
    .min(1, 'O nome do arquivo é obrigatório.'),
  status: importStatusSchema.optional(),
  totalRows: contadorSchema('totalRows').optional(),
  successRows: contadorSchema('successRows').optional(),
  errorRows: contadorSchema('errorRows').optional(),
  errors: z
    .array(importErrorSchema, { error: 'errors deve ser uma lista.' })
    .optional(),
  finishedAt: z.coerce.date({ error: 'Data de término inválida.' }).optional(),
});

// Na atualização, errors e finishedAt também aceitam null (limpar o valor).
export const updateImportJobSchema = createImportJobSchema.partial().extend({
  errors: z
    .array(importErrorSchema, { error: 'errors deve ser uma lista.' })
    .nullable()
    .optional(),
  finishedAt: z.coerce
    .date({ error: 'Data de término inválida.' })
    .nullable()
    .optional(),
});

export const listImportJobsQuerySchema = z
  .object({
    status: importStatusSchema.optional(),
  })
  .extend(paginationQuerySchema.shape);

export const importJobIdSchema = z.uuid('Identificador inválido.');

export type CreateImportJobDto = z.infer<typeof createImportJobSchema>;
export type UpdateImportJobDto = z.infer<typeof updateImportJobSchema>;
export type ListImportJobsQuery = z.infer<typeof listImportJobsQuerySchema>;
