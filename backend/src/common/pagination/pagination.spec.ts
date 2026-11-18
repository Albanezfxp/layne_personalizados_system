import { describe, expect, it } from 'vitest';
import {
  buildPaginated,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  paginationQuerySchema,
  toSkipTake,
} from './pagination.js';

describe('paginationQuerySchema', () => {
  it('aplica os defaults (page 1, limit 20)', () => {
    expect(paginationQuerySchema.parse({})).toEqual({
      page: 1,
      limit: DEFAULT_LIMIT,
    });
  });

  it('converte strings da query em números', () => {
    expect(paginationQuerySchema.parse({ page: '3', limit: '50' })).toEqual({
      page: 3,
      limit: 50,
    });
  });

  it.each([
    [{ page: '0' }],
    [{ page: '-1' }],
    [{ page: '1.5' }],
    [{ limit: '0' }],
    [{ limit: String(MAX_LIMIT + 1) }],
    [{ limit: 'abc' }],
  ])('rejeita %j', (input) => {
    expect(paginationQuerySchema.safeParse(input).success).toBe(false);
  });

  it('aceita o limite máximo', () => {
    expect(
      paginationQuerySchema.parse({ limit: String(MAX_LIMIT) }).limit,
    ).toBe(MAX_LIMIT);
  });
});

describe('toSkipTake', () => {
  it('calcula skip/take', () => {
    expect(toSkipTake({ page: 1, limit: 20 })).toEqual({ skip: 0, take: 20 });
    expect(toSkipTake({ page: 3, limit: 10 })).toEqual({ skip: 20, take: 10 });
  });
});

describe('buildPaginated', () => {
  it('monta data e meta no meio das páginas', () => {
    const res = buildPaginated(['a', 'b'], 45, { page: 2, limit: 20 });
    expect(res.data).toEqual(['a', 'b']);
    expect(res.meta).toEqual({
      total: 45,
      page: 2,
      limit: 20,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
  });

  it('primeira página: sem página anterior', () => {
    const { meta } = buildPaginated([], 45, { page: 1, limit: 20 });
    expect(meta.hasPreviousPage).toBe(false);
    expect(meta.hasNextPage).toBe(true);
  });

  it('última página: sem próxima', () => {
    const { meta } = buildPaginated([], 45, { page: 3, limit: 20 });
    expect(meta.hasNextPage).toBe(false);
  });

  it('lista vazia mantém totalPages = 1', () => {
    const { meta } = buildPaginated([], 0, { page: 1, limit: 20 });
    expect(meta.totalPages).toBe(1);
    expect(meta.hasNextPage).toBe(false);
    expect(meta.hasPreviousPage).toBe(false);
  });

  it('total múltiplo exato do limit não cria página extra', () => {
    expect(buildPaginated([], 40, { page: 1, limit: 20 }).meta.totalPages).toBe(
      2,
    );
  });
});
