import { z } from 'zod';
import { camposFromRascunho } from '../art-files/art-files.schema.js';
import { createCustomerSchema } from '../customers/customers.schema.js';
import {
  baseSchema,
  validarModo,
} from '../item-customizations/item-customizations.schema.js';
import {
  camposEnderecoObrigatorios,
  orderBase,
} from '../orders/orders.schema.js';

// Só o que o cliente informa sobre a entrega: preço, frete, total e status saem do servidor.
const entregaBase = orderBase.pick({
  deliveryType: true,
  addressZip: true,
  addressStreet: true,
  addressNumber: true,
  addressComplement: true,
  addressNeighborhood: true,
  addressCity: true,
  addressState: true,
});

export const entregaSchema = entregaBase.superRefine((data, ctx) => {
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

// Arte enviada pelo editor/upload: o cliente só aponta o rascunho; o servidor o promove.
const arteSchema = camposFromRascunho
  .omit({ customizationId: true })
  .refine((d) => d.type === 'PREVIEW' || !d.chaveRascunho.endsWith('.webp'), {
    path: ['chaveRascunho'],
    message: 'WEBP só é aceito no preview.',
  });

const personalizacaoSchema = baseSchema
  .omit({ orderItemId: true, positioningNotes: true })
  .extend({ artes: z.array(arteSchema).max(20).default([]) })
  .superRefine(validarModo);

const itemSchema = z.object({
  produto: z.string({ error: 'Produto é obrigatório.' }).trim().min(1).max(200),
  cor: z.string({ error: 'Cor é obrigatória.' }).trim().min(1).max(200),
  opcao: z.string().trim().min(1).max(200).nullable(),
  quantidade: z
    .number({ error: 'Quantidade inválida.' })
    .int('Quantidade inválida.')
    .min(1, 'Quantidade inválida.')
    .max(9999, 'Quantidade inválida.'),
  personalizacao: personalizacaoSchema.optional(),
});

export const checkoutSchema = z.object({
  cliente: createCustomerSchema,
  entrega: entregaSchema,
  itens: z
    .array(itemSchema)
    .min(1, 'A sacola está vazia.')
    .max(50, 'Itens demais na sacola.'),
});

export type CheckoutDto = z.infer<typeof checkoutSchema>;
export type CheckoutItemDto = CheckoutDto['itens'][number];
