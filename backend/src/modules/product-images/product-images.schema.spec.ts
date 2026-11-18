import { describe, expect, it } from 'vitest';
import {
  createProductImageSchema,
  listProductImagesQuerySchema,
  updateProductImageSchema,
} from './product-images.schema.js';

const base = { productId: 'p1', url: 'https://x.com/a.png' };

describe('createProductImageSchema', () => {
  it('aceita dados mínimos válidos', () => {
    const r = createProductImageSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).toEqual(base);
      expect(r.data.order).toBeUndefined();
    }
  });

  it('aceita alt, order e alt nulo', () => {
    expect(
      createProductImageSchema.safeParse({ ...base, alt: 'foto', order: 1 })
        .success,
    ).toBe(true);
    const r = createProductImageSchema.safeParse({ ...base, alt: null });
    expect(r.success && r.data.alt).toBeNull();
  });

  it('faz trim da url', () => {
    const r = createProductImageSchema.safeParse({
      ...base,
      url: '  https://x.com/b.png  ',
    });
    expect(r.success && r.data.url).toBe('https://x.com/b.png');
  });

  it('rejeita url vazia ou só com espaços', () => {
    expect(
      createProductImageSchema.safeParse({ ...base, url: '' }).success,
    ).toBe(false);
    expect(
      createProductImageSchema.safeParse({ ...base, url: '   ' }).success,
    ).toBe(false);
  });

  it('rejeita url ausente ou não string', () => {
    expect(
      createProductImageSchema.safeParse({ productId: 'p1' }).success,
    ).toBe(false);
    expect(
      createProductImageSchema.safeParse({ ...base, url: 123 }).success,
    ).toBe(false);
  });

  it('exige productId não vazio', () => {
    expect(createProductImageSchema.safeParse({ url: 'u' }).success).toBe(
      false,
    );
    expect(
      createProductImageSchema.safeParse({ ...base, productId: '' }).success,
    ).toBe(false);
  });

  it('order aceita string numérica via coerce', () => {
    const r = createProductImageSchema.safeParse({ ...base, order: '3' });
    expect(r.success && r.data.order).toBe(3);
  });

  it('order rejeita decimal e texto não numérico', () => {
    expect(
      createProductImageSchema.safeParse({ ...base, order: 1.5 }).success,
    ).toBe(false);
    expect(
      createProductImageSchema.safeParse({ ...base, order: '1.5' }).success,
    ).toBe(false);
    expect(
      createProductImageSchema.safeParse({ ...base, order: 'abc' }).success,
    ).toBe(false);
  });

  it('order aceita zero e negativo inteiro', () => {
    expect(
      createProductImageSchema.safeParse({ ...base, order: 0 }).success,
    ).toBe(true);
    expect(
      createProductImageSchema.safeParse({ ...base, order: -1 }).success,
    ).toBe(true);
  });

  it('rejeita alt que não seja string ou null', () => {
    expect(
      createProductImageSchema.safeParse({ ...base, alt: 5 }).success,
    ).toBe(false);
  });
});

describe('updateProductImageSchema', () => {
  it('aceita objeto vazio', () => {
    expect(updateProductImageSchema.safeParse({}).success).toBe(true);
  });

  it('aceita atualização parcial', () => {
    const r = updateProductImageSchema.safeParse({ order: '4' });
    expect(r.success && r.data).toEqual({ order: 4 });
  });

  it('mantém validações dos campos informados', () => {
    expect(updateProductImageSchema.safeParse({ url: '  ' }).success).toBe(
      false,
    );
    expect(updateProductImageSchema.safeParse({ productId: '' }).success).toBe(
      false,
    );
    expect(updateProductImageSchema.safeParse({ order: 1.2 }).success).toBe(
      false,
    );
  });

  it('faz trim da url e aceita alt nulo', () => {
    const r = updateProductImageSchema.safeParse({ url: ' u ', alt: null });
    expect(r.success && r.data).toEqual({ url: 'u', alt: null });
  });
});

describe('listProductImagesQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listProductImagesQuerySchema.safeParse({});
    expect(r.success && r.data).toEqual({ page: 1, limit: 20 });
  });

  it('aceita productId e converte page/limit', () => {
    const r = listProductImagesQuerySchema.safeParse({
      productId: 'p1',
      page: '2',
      limit: '10',
    });
    expect(r.success && r.data).toEqual({
      productId: 'p1',
      page: 2,
      limit: 10,
    });
  });

  it('rejeita productId vazio, limit acima do máximo e page zero', () => {
    expect(
      listProductImagesQuerySchema.safeParse({ productId: '' }).success,
    ).toBe(false);
    expect(listProductImagesQuerySchema.safeParse({ limit: 101 }).success).toBe(
      false,
    );
    expect(listProductImagesQuerySchema.safeParse({ page: 0 }).success).toBe(
      false,
    );
  });
});
