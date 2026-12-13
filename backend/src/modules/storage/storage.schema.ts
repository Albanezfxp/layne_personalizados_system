import { z } from 'zod';
import {
  TAMANHO_MAXIMO_ARTE_BYTES,
  TIPOS_ARTE_PERMITIDOS,
} from './storage.constants.js';

const tiposPermitidos = Object.keys(TIPOS_ARTE_PERMITIDOS) as [
  string,
  ...string[],
];

export const pedidoIdSchema = z
  .string({ error: 'O pedido é obrigatório.' })
  .trim()
  .min(1, 'O pedido é obrigatório.')
  .max(64, 'O id do pedido é muito longo.')
  .regex(/^[A-Za-z0-9_-]+$/, 'O id do pedido contém caracteres inválidos.');

export const gerarUrlUploadSchema = z.object({
  pedidoId: pedidoIdSchema,
  nomeArquivo: z
    .string({ error: 'O nome do arquivo é obrigatório.' })
    .trim()
    .min(1, 'O nome do arquivo é obrigatório.')
    .max(255, 'O nome do arquivo é muito longo.'),
  contentType: z.enum(tiposPermitidos, {
    error: 'Tipo de arquivo não suportado. Use PNG, JPEG, WEBP, SVG ou PDF.',
  }),
  tamanho: z
    .number({ error: 'O tamanho deve ser um número.' })
    .int('O tamanho deve ser um inteiro.')
    .positive('O tamanho deve ser maior que zero.')
    .max(
      TAMANHO_MAXIMO_ARTE_BYTES,
      `O arquivo excede o limite de ${TAMANHO_MAXIMO_ARTE_BYTES / 1024 / 1024} MB.`,
    ),
});

export const gerarUrlDownloadSchema = z.object({
  chave: z
    .string({ error: 'A chave é obrigatória.' })
    .trim()
    .min(1, 'A chave é obrigatória.')
    .max(512, 'A chave é muito longa.')
    .regex(
      /^artes\/[A-Za-z0-9_-]+\/[0-9a-f-]{36}\.(png|jpg|webp|svg|pdf)$/,
      'Chave inválida.',
    ),
});

export const gerarUrlRascunhoSchema = z.object({
  contentType: z.enum(['image/png', 'image/jpeg', 'image/webp'], {
    error: 'Tipo de arquivo não suportado. Use PNG, JPEG ou WEBP.',
  }),
  tamanho: z
    .number({ error: 'O tamanho deve ser um número.' })
    .int('O tamanho deve ser um inteiro.')
    .positive('O tamanho deve ser maior que zero.')
    .max(
      TAMANHO_MAXIMO_ARTE_BYTES,
      `O arquivo excede o limite de ${TAMANHO_MAXIMO_ARTE_BYTES / 1024 / 1024} MB.`,
    ),
});

export type GerarUrlRascunhoDto = z.infer<typeof gerarUrlRascunhoSchema>;
export type GerarUrlUploadDto = z.infer<typeof gerarUrlUploadSchema>;
export type GerarUrlDownloadDto = z.infer<typeof gerarUrlDownloadSchema>;
