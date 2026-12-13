import { z } from 'zod';
import { PRODUCT_HIGHLIGHTS } from './products.schema.js';

/*
 * Formulário de edição de produto do painel. Os nomes seguem o front (pt-BR) e o preço vai em
 * centavos, como no resto do painel.
 */

const nome = z
  .string({ error: 'O nome é obrigatório' })
  .trim()
  .min(1, 'O nome é obrigatório')
  .max(200, 'O nome deve ter no máximo 200 caracteres');

const precoCentavos = z
  .number({ error: 'Preço inválido' })
  .int('Preço inválido')
  .min(1, 'Informe o preço')
  .max(10_000_000, 'Preço alto demais');

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres`)
    .nullish()
    .transform((v) => (v ? v : null));

const estoque = z
  .number({ error: 'Estoque inválido' })
  .int('O estoque deve ser um número inteiro')
  .min(0, 'O estoque não pode ser negativo')
  .max(1_000_000, 'Estoque alto demais');

const campos = {
  nome,
  precoCentavos,
  capacidade: textoOpcional(40),
  descricao: textoOpcional(2000),
  /** Slug da categoria. */
  categoria: z.string().trim().min(1, 'Escolha a categoria'),
  destaque: z
    .enum(PRODUCT_HIGHLIGHTS, { error: 'Destaque inválido' })
    .nullish()
    .transform((v) => v ?? null),
  /** Sob demanda: sem limite de quantidade (o estoque das cores é ignorado). */
  sobDemanda: z.boolean({ error: 'Valor inválido' }).optional(),
};

/** POST: produto do catálogo fixo que ainda não está no banco, casado pelo SKU. */
export const criarProdutoPainelSchema = z.object({
  sku: z.string().trim().min(1, 'SKU obrigatório'),
  ...campos,
  variantes: z
    .array(
      z.object({
        /** Slug da cor (null quando o produto não tem cor). */
        cor: z.string().trim().min(1).nullable(),
        opcao: z.string().trim().min(1).nullable(),
        estoque,
      }),
    )
    .max(500),
});

/** PATCH: produto que já está no banco. O formulário manda todos os campos; o estoque muda só nas variantes listadas. */
export const atualizarProdutoPainelSchema = z.object({
  ...campos,
  variantes: z
    .array(z.object({ id: z.string().min(1), estoque }))
    .max(500)
    .default([]),
});

export type CriarProdutoPainelDto = z.infer<typeof criarProdutoPainelSchema>;
export type AtualizarProdutoPainelDto = z.infer<
  typeof atualizarProdutoPainelSchema
>;
