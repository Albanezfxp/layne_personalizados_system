import { z } from 'zod';

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

/**
 * Parâmetros de paginação por página (`?page=1&limit=20`).
 * Use com `.extend(paginationQuerySchema.shape)` nos schemas de listagem.
 */
export const paginationQuerySchema = z.object({
  page: z.coerce
    .number({ error: 'O parâmetro page deve ser um número.' })
    .int('O parâmetro page deve ser um número inteiro.')
    .min(1, 'O parâmetro page deve ser maior ou igual a 1.')
    .default(DEFAULT_PAGE),
  limit: z.coerce
    .number({ error: 'O parâmetro limit deve ser um número.' })
    .int('O parâmetro limit deve ser um número inteiro.')
    .min(1, 'O parâmetro limit deve ser maior ou igual a 1.')
    .max(MAX_LIMIT, `O parâmetro limit deve ser no máximo ${MAX_LIMIT}.`)
    .default(DEFAULT_LIMIT),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

/** Converte page/limit em `skip`/`take` do Prisma. */
export function toSkipTake({ page, limit }: PaginationQuery) {
  return { skip: (page - 1) * limit, take: limit };
}

/** Monta a resposta padrão `{ data, meta }`. */
export function buildPaginated<T>(
  data: T[],
  total: number,
  { page, limit }: PaginationQuery,
): Paginated<T> {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    data,
    meta: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}
