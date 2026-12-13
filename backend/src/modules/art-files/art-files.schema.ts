import { z } from 'zod';
import { paginationQuerySchema } from '../../common/pagination/pagination.js';

export const ART_FILE_TYPES = ['ORIGINAL', 'PREVIEW', 'FINAL_HD'] as const;

export const ART_FILE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
] as const;

// Caminho relativo no storage: sem "..", sem "/" inicial, sem letra de drive e sem "\".
const storagePathSchema = z
  .string({ error: 'O caminho de armazenamento é obrigatório.' })
  .trim()
  .min(1, 'O caminho de armazenamento não pode ser vazio.')
  .max(1024, 'O caminho de armazenamento é muito longo.')
  .refine((p) => !p.includes('..'), {
    message: 'O caminho de armazenamento não pode conter "..".',
  })
  .refine((p) => !p.startsWith('/') && !p.startsWith('\\'), {
    message: 'O caminho de armazenamento não pode começar com "/".',
  })
  .refine((p) => !/^[A-Za-z]:/.test(p), {
    message: 'O caminho de armazenamento não pode começar com letra de drive.',
  })
  .refine((p) => !p.includes('\\') && !p.includes('\0'), {
    message: 'O caminho de armazenamento contém caracteres inválidos.',
  });

export const createArtFileSchema = z.object({
  customizationId: z
    .string({ error: 'A personalização é obrigatória.' })
    .min(1, 'A personalização é obrigatória.'),
  type: z.enum(ART_FILE_TYPES, {
    error: 'Tipo inválido. Use ORIGINAL, PREVIEW ou FINAL_HD.',
  }),
  storagePath: storagePathSchema,
  mimeType: z.enum(ART_FILE_MIME_TYPES, {
    error: 'Tipo de arquivo não suportado. Use PNG, JPEG, WEBP, SVG ou PDF.',
  }),
  sizeBytes: z
    .number({ error: 'O tamanho deve ser um número.' })
    .int('O tamanho deve ser um inteiro.')
    .positive('O tamanho deve ser maior que zero.'),
  width: z
    .number({ error: 'A largura deve ser um número.' })
    .int('A largura deve ser um inteiro.')
    .positive('A largura deve ser maior que zero.')
    .nullish(),
  height: z
    .number({ error: 'A altura deve ser um número.' })
    .int('A altura deve ser um inteiro.')
    .positive('A altura deve ser maior que zero.')
    .nullish(),
});

export const camposFromRascunho = z.object({
  customizationId: z
    .string({ error: 'A personalização é obrigatória.' })
    .min(1, 'A personalização é obrigatória.'),
  type: z.enum(ART_FILE_TYPES, {
    error: 'Tipo inválido. Use ORIGINAL, PREVIEW ou FINAL_HD.',
  }),
  chaveRascunho: z
    .string({ error: 'A chave do rascunho é obrigatória.' })
    .regex(
      /^rascunhos\/[0-9a-f-]{36}\.(png|jpg|webp)$/,
      'Chave de rascunho inválida.',
    ),
  width: z.number().int().positive().nullish(),
  height: z.number().int().positive().nullish(),
});

// A arte em alta e os originais vão para a impressão: WebP só vale para o preview.
export const createFromRascunhoSchema = camposFromRascunho.refine(
  (d) => d.type === 'PREVIEW' || !d.chaveRascunho.endsWith('.webp'),
  { path: ['chaveRascunho'], message: 'WEBP só é aceito no preview.' },
);

export type CreateFromRascunhoDto = z.infer<typeof createFromRascunhoSchema>;

export const updateArtFileSchema = createArtFileSchema.partial();

export const listArtFilesQuerySchema = z
  .object({
    customizationId: z.string().min(1).optional(),
    type: z
      .enum(ART_FILE_TYPES, {
        error: 'Tipo inválido. Use ORIGINAL, PREVIEW ou FINAL_HD.',
      })
      .optional(),
  })
  .extend(paginationQuerySchema.shape);

export const idParamSchema = z.string().min(1, 'O id é obrigatório.');

export type CreateArtFileDto = z.infer<typeof createArtFileSchema>;
export type UpdateArtFileDto = z.infer<typeof updateArtFileSchema>;
export type ListArtFilesQuery = z.infer<typeof listArtFilesQuerySchema>;
