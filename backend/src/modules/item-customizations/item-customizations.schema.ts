import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

// Valor JSON arbitrário (objeto, array, string, número, booleano ou null).
type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(z.string(), jsonSchema),
  ]),
);

const modeSchema = z.enum(['EDITOR_2D', 'UPLOAD_SIMPLES'], {
  error: 'Modo de personalização inválido. Use EDITOR_2D ou UPLOAD_SIMPLES',
});

const baseSchema = z.object({
  orderItemId: z
    .string({ error: 'O item do pedido é obrigatório' })
    .min(1, 'O item do pedido é obrigatório'),
  mode: modeSchema,
  text: z.string({ error: 'Texto inválido' }).nullish(),
  notes: z.string({ error: 'Observações inválidas' }).nullish(),
  positioningNotes: z
    .string({ error: 'Preferências de posicionamento inválidas' })
    .nullish(),
  wantsArtApproval: z
    .boolean({ error: 'Informe verdadeiro ou falso para aprovação da arte' })
    .default(false),
  designJson: jsonSchema.optional(),
});

type Candidate = { mode?: string; designJson?: unknown };

// Modo UPLOAD_SIMPLES não pode ter designJson.
function validarModo(data: Candidate, ctx: z.RefinementCtx) {
  if (
    data.mode === 'UPLOAD_SIMPLES' &&
    data.designJson !== undefined &&
    data.designJson !== null
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['designJson'],
      message: 'O modo UPLOAD_SIMPLES não permite designJson',
    });
  }
}

export const createItemCustomizationSchema =
  baseSchema.superRefine(validarModo);

// No update, wantsArtApproval não recebe default (senão sobrescreveria o valor atual).
export const updateItemCustomizationSchema = baseSchema
  .partial()
  .extend({
    wantsArtApproval: baseSchema.shape.wantsArtApproval.unwrap().optional(),
  })
  .superRefine(validarModo);

export const listItemCustomizationsQuerySchema = z
  .object({
    orderItemId: z.string().min(1).optional(),
  })
  .extend(paginationQuerySchema.shape);

export const idParamSchema = z.string().min(1, 'Identificador inválido');

export type CreateItemCustomizationDto = z.infer<
  typeof createItemCustomizationSchema
>;
export type UpdateItemCustomizationDto = z.infer<
  typeof updateItemCustomizationSchema
>;
export type ListItemCustomizationsQuery = z.infer<
  typeof listItemCustomizationsQuerySchema
>;
