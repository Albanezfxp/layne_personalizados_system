import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

// CEP: aceita com ou sem hífen/pontos; normaliza para 8 dígitos.
const cepSchema = z
  .string({ error: 'CEP inválido' })
  .transform((v) => v.replace(/\D/g, ''))
  .pipe(z.string().regex(/^\d{8}$/, 'CEP deve ter 8 dígitos'));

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
  });

const baseShape = {
  name: z
    .string({ error: 'Nome é obrigatório' })
    .trim()
    .min(1, 'Nome é obrigatório'),
  neighborhood: z.string().trim().min(1, 'Bairro inválido').nullish(),
  cepStart: cepSchema.nullish(),
  cepEnd: cepSchema.nullish(),
  fee: feeSchema,
  estimatedDays: z
    .number({ error: 'Prazo inválido' })
    .int('Prazo deve ser inteiro')
    .min(0, 'Prazo não pode ser negativo')
    .nullish(),
  active: z.boolean({ error: 'Campo ativo inválido' }).optional(),
};

const baseObject = z.object(baseShape);

type ZoneShape = {
  neighborhood?: string | null;
  cepStart?: string | null;
  cepEnd?: string | null;
};

/** Regras cruzadas: bairro OU faixa completa de CEP, e início <= fim. */
export function validateZoneRules(
  data: ZoneShape,
  ctx: {
    addIssue: (issue: {
      code: 'custom';
      message: string;
      path?: string[];
    }) => void;
  },
): void {
  const hasRange = !!data.cepStart && !!data.cepEnd;
  const hasPartialRange = !!data.cepStart !== !!data.cepEnd;
  if (hasPartialRange) {
    ctx.addIssue({
      code: 'custom',
      message: 'Informe cepStart e cepEnd juntos',
      path: ['cepEnd'],
    });
  }
  if (!data.neighborhood && !hasRange && !hasPartialRange) {
    ctx.addIssue({
      code: 'custom',
      message: 'Informe o bairro ou a faixa de CEP (cepStart e cepEnd)',
      path: ['neighborhood'],
    });
  }
  if (hasRange && data.cepStart! > data.cepEnd!) {
    ctx.addIssue({
      code: 'custom',
      message: 'cepStart não pode ser maior que cepEnd',
      path: ['cepStart'],
    });
  }
}

export const createShippingZoneSchema =
  baseObject.superRefine(validateZoneRules);

// Update = partial do create. As regras cruzadas são reaplicadas no service
// sobre o registro mesclado (o parcial sozinho não tem contexto suficiente).
export const updateShippingZoneSchema = baseObject.partial();

export const listShippingZonesQuerySchema = z
  .object({
    active: z
      .enum(['true', 'false'], { error: "active deve ser 'true' ou 'false'" })
      .transform((v) => v === 'true')
      .optional(),
  })
  .extend(paginationQuerySchema.shape);

export const quoteQuerySchema = z
  .object({
    cep: cepSchema.optional(),
    neighborhood: z.string().trim().min(1).optional(),
  })
  .refine((q) => q.cep || q.neighborhood, {
    error: 'Informe o CEP ou o bairro',
  });

export type CreateShippingZoneDto = z.infer<typeof createShippingZoneSchema>;
export type UpdateShippingZoneDto = z.infer<typeof updateShippingZoneSchema>;
export type ListShippingZonesQuery = z.infer<
  typeof listShippingZonesQuerySchema
>;
export type QuoteQuery = z.infer<typeof quoteQuerySchema>;
