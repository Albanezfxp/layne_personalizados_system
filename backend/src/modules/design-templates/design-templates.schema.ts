import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

const inteiroPositivo = (campo: string) =>
  z
    .number({ error: `${campo} deve ser um número` })
    .int(`${campo} deve ser um número inteiro`)
    .positive(`${campo} deve ser maior que zero`);

const inteiroNaoNegativo = (campo: string) =>
  z
    .number({ error: `${campo} deve ser um número` })
    .int(`${campo} deve ser um número inteiro`)
    .min(0, `${campo} não pode ser negativo`);

// Campos comuns (id, createdAt e updatedAt são gerenciados pelo banco)
const baseShape = {
  productId: z
    .string({ error: 'productId é obrigatório' })
    .min(1, 'productId é obrigatório'),
  name: z.string({ error: 'name é obrigatório' }).min(1, 'name é obrigatório'),
  baseImageUrl: z
    .string({ error: 'baseImageUrl é obrigatório' })
    .min(1, 'baseImageUrl é obrigatório'),
  printX: inteiroNaoNegativo('printX'),
  printY: inteiroNaoNegativo('printY'),
  printWidth: inteiroPositivo('printWidth'),
  printHeight: inteiroPositivo('printHeight'),
  printWidthMm: inteiroPositivo('printWidthMm'),
  printHeightMm: inteiroPositivo('printHeightMm'),
  minDpi: inteiroPositivo('minDpi'),
};

export const createDesignTemplateSchema = z.object({
  ...baseShape,
  minDpi: baseShape.minDpi.default(150),
});

// Atualização parcial: sem default, para não sobrescrever minDpi sem querer
export const updateDesignTemplateSchema = z.object(baseShape).partial();

export type CreateDesignTemplateDto = z.infer<
  typeof createDesignTemplateSchema
>;
export type UpdateDesignTemplateDto = z.infer<
  typeof updateDesignTemplateSchema
>;

export const listDesignTemplatesQuerySchema = z
  .object({ productId: z.string().min(1).optional() })
  .extend(paginationQuerySchema.shape);

export type ListDesignTemplatesQuery = z.infer<
  typeof listDesignTemplatesQuerySchema
>;
