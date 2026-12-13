import { z } from 'zod';
import { CIDADES_ATENDIDAS } from './normalizar-nome.js';

// Decimal: número ou string numérica, sempre >= 0.
const feeSchema = z
  .union(
    [
      z.number({ error: 'Valor do frete inválido' }),
      z.string().regex(/^\d+(\.\d+)?$/, 'Valor do frete inválido'),
    ],
    { error: 'Valor do frete inválido' },
  )
  .refine((v) => Number.isFinite(Number(v)) && Number(v) >= 0, {
    error: 'O frete não pode ser negativo',
  })
  .transform((v) => Number(v).toFixed(2));

const idSchema = z.string({ error: 'Id inválido' }).min(1, 'Id inválido');

const grupoShape = {
  name: z
    .string({ error: 'Nome é obrigatório' })
    .trim()
    .min(1, 'Nome é obrigatório')
    .max(60, 'Use no máximo 60 caracteres'),
  fee: feeSchema,
  estimatedDays: z
    .number({ error: 'Prazo inválido' })
    .int('Prazo deve ser inteiro')
    .min(0, 'Prazo não pode ser negativo')
    .max(60, 'Prazo máximo de 60 dias')
    .nullish(),
  aConfirmar: z.boolean({ error: 'Campo inválido' }).optional(),
  active: z.boolean({ error: 'Campo ativo inválido' }).optional(),
};

export const createShippingZoneSchema = z.object(grupoShape);
export const updateShippingZoneSchema = z.object(grupoShape).partial();

/** Move bairros para um grupo que já existe, ou para um grupo novo criado na hora. */
export const moveNeighborhoodsSchema = z
  .object({
    ids: z
      .array(idSchema)
      .min(1, 'Selecione ao menos um bairro')
      .max(200, 'Selecione no máximo 200 bairros por vez'),
    zoneId: idSchema.optional(),
    newZone: createShippingZoneSchema.optional(),
  })
  .refine((v) => !!v.zoneId !== !!v.newZone, {
    error: 'Informe o grupo de destino ou os dados de um grupo novo',
  });

/** Bairro novo: a cidade é uma das duas atendidas e o grupo define frete e prazo. */
export const createNeighborhoodSchema = z.object({
  city: z.enum(CIDADES_ATENDIDAS, {
    error: 'Escolha Cabedelo ou João Pessoa',
  }),
  name: z
    .string({ error: 'Nome é obrigatório' })
    .trim()
    .min(1, 'Nome é obrigatório')
    .max(80, 'Use no máximo 80 caracteres'),
  zoneId: idSchema,
});

/** Liga ou desliga vários bairros de uma vez (sem apagar nada). */
export const setNeighborhoodsActiveSchema = z.object({
  ids: z
    .array(idSchema)
    .min(1, 'Selecione ao menos um bairro')
    .max(200, 'Selecione no máximo 200 bairros por vez'),
  active: z.boolean({ error: 'Campo ativo inválido' }),
});

export const updateNeighborhoodSchema = z.object({
  active: z.boolean({ error: 'Campo ativo inválido' }),
});

export type CreateShippingZoneDto = z.infer<typeof createShippingZoneSchema>;
export type UpdateShippingZoneDto = z.infer<typeof updateShippingZoneSchema>;
export type MoveNeighborhoodsDto = z.infer<typeof moveNeighborhoodsSchema>;
export type CreateNeighborhoodDto = z.infer<typeof createNeighborhoodSchema>;
export type SetNeighborhoodsActiveDto = z.infer<
  typeof setNeighborhoodsActiveSchema
>;
export type UpdateNeighborhoodDto = z.infer<typeof updateNeighborhoodSchema>;
