import { describe, expect, it } from 'vitest';
import {
  categoryIdSchema,
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
} from './categories.schema.js';

const UUID = '3f6c1d0e-8a4b-4c2e-9d7a-1b2c3d4e5f60';

describe('createCategorySchema', () => {
  it('aceita payload mínimo (name e slug)', () => {
    const r = createCategorySchema.safeParse({
      name: 'Canecas',
      slug: 'canecas',
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).toEqual({ name: 'Canecas', slug: 'canecas' });
    }
  });

  it('aceita payload completo', () => {
    const r = createCategorySchema.safeParse({
      name: 'Canecas',
      slug: 'canecas-2',
      order: 3,
      parentId: UUID,
    });
    expect(r.success).toBe(true);
  });

  it('aplica trim em name e slug', () => {
    const r = createCategorySchema.safeParse({
      name: '  Canecas  ',
      slug: '  canecas  ',
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.name).toBe('Canecas');
      expect(r.data.slug).toBe('canecas');
    }
  });

  it('exige name e slug', () => {
    expect(createCategorySchema.safeParse({ slug: 'a' }).success).toBe(false);
    expect(createCategorySchema.safeParse({ name: 'A' }).success).toBe(false);
    expect(createCategorySchema.safeParse({}).success).toBe(false);
  });

  it('rejeita name vazio ou só com espaços', () => {
    expect(
      createCategorySchema.safeParse({ name: '', slug: 'a' }).success,
    ).toBe(false);
    expect(
      createCategorySchema.safeParse({ name: '   ', slug: 'a' }).success,
    ).toBe(false);
  });

  it('limita name a 120 caracteres', () => {
    expect(
      createCategorySchema.safeParse({ name: 'a'.repeat(120), slug: 'a' })
        .success,
    ).toBe(true);
    expect(
      createCategorySchema.safeParse({ name: 'a'.repeat(121), slug: 'a' })
        .success,
    ).toBe(false);
  });

  it('limita slug a 140 caracteres', () => {
    expect(
      createCategorySchema.safeParse({ name: 'A', slug: 'a'.repeat(140) })
        .success,
    ).toBe(true);
    expect(
      createCategorySchema.safeParse({ name: 'A', slug: 'a'.repeat(141) })
        .success,
    ).toBe(false);
  });

  it.each(['a', 'abc', 'a1', '123', 'caneca-branca', 'a-b-c-1'])(
    'aceita slug válido "%s"',
    (slug) => {
      expect(createCategorySchema.safeParse({ name: 'A', slug }).success).toBe(
        true,
      );
    },
  );

  it.each([
    'Caneca',
    'caneca branca',
    'caneca_branca',
    '-caneca',
    'caneca-',
    'caneca--branca',
    'cañeca',
    'caneca!',
    '',
  ])('rejeita slug inválido "%s"', (slug) => {
    expect(createCategorySchema.safeParse({ name: 'A', slug }).success).toBe(
      false,
    );
  });

  it('rejeita tipos errados em name e slug', () => {
    expect(createCategorySchema.safeParse({ name: 1, slug: 'a' }).success).toBe(
      false,
    );
    expect(createCategorySchema.safeParse({ name: 'A', slug: 1 }).success).toBe(
      false,
    );
  });

  it('valida order como inteiro', () => {
    const base = { name: 'A', slug: 'a' };
    expect(createCategorySchema.safeParse({ ...base, order: 0 }).success).toBe(
      true,
    );
    expect(createCategorySchema.safeParse({ ...base, order: -1 }).success).toBe(
      true,
    );
    expect(
      createCategorySchema.safeParse({ ...base, order: 1.5 }).success,
    ).toBe(false);
    expect(
      createCategorySchema.safeParse({ ...base, order: '1' }).success,
    ).toBe(false);
  });

  it('valida parentId como uuid, aceitando null', () => {
    const base = { name: 'A', slug: 'a' };
    expect(
      createCategorySchema.safeParse({ ...base, parentId: UUID }).success,
    ).toBe(true);
    const nulo = createCategorySchema.safeParse({ ...base, parentId: null });
    expect(nulo.success).toBe(true);
    if (nulo.success) expect(nulo.data.parentId).toBeNull();
    expect(
      createCategorySchema.safeParse({ ...base, parentId: 'abc' }).success,
    ).toBe(false);
  });

  it('não define defaults para campos opcionais', () => {
    const r = createCategorySchema.safeParse({ name: 'A', slug: 'a' });
    expect(r.success && 'order' in r.data).toBe(false);
    expect(r.success && 'parentId' in r.data).toBe(false);
  });
});

describe('updateCategorySchema', () => {
  it('aceita objeto vazio (update parcial)', () => {
    const r = updateCategorySchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({});
  });

  it('aceita apenas um campo', () => {
    expect(updateCategorySchema.safeParse({ name: 'Novo' }).success).toBe(true);
    expect(updateCategorySchema.safeParse({ slug: 'novo' }).success).toBe(true);
    expect(updateCategorySchema.safeParse({ order: 5 }).success).toBe(true);
    expect(updateCategorySchema.safeParse({ parentId: null }).success).toBe(
      true,
    );
  });

  it('mantém as validações dos campos informados', () => {
    expect(updateCategorySchema.safeParse({ name: '' }).success).toBe(false);
    expect(updateCategorySchema.safeParse({ slug: 'Slug Ruim' }).success).toBe(
      false,
    );
    expect(updateCategorySchema.safeParse({ order: 1.2 }).success).toBe(false);
    expect(updateCategorySchema.safeParse({ parentId: 'abc' }).success).toBe(
      false,
    );
  });

  it('aplica trim nos campos informados', () => {
    const r = updateCategorySchema.safeParse({ name: '  X  ' });
    expect(r.success && r.data.name).toBe('X');
  });
});

describe('listCategoriesQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listCategoriesQuerySchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.page).toBe(1);
      expect(r.data.limit).toBe(20);
      expect(r.data.parentId).toBeUndefined();
      expect(r.data.root).toBeUndefined();
    }
  });

  it('converte page e limit de string para número', () => {
    const r = listCategoriesQuerySchema.safeParse({ page: '2', limit: '50' });
    expect(r.success && r.data).toMatchObject({ page: 2, limit: 50 });
  });

  it('rejeita page/limit inválidos', () => {
    expect(listCategoriesQuerySchema.safeParse({ page: '0' }).success).toBe(
      false,
    );
    expect(listCategoriesQuerySchema.safeParse({ limit: '0' }).success).toBe(
      false,
    );
    expect(listCategoriesQuerySchema.safeParse({ limit: '101' }).success).toBe(
      false,
    );
    expect(listCategoriesQuerySchema.safeParse({ page: '1.5' }).success).toBe(
      false,
    );
    expect(listCategoriesQuerySchema.safeParse({ page: 'abc' }).success).toBe(
      false,
    );
  });

  it('aceita parentId uuid e rejeita inválido', () => {
    const ok = listCategoriesQuerySchema.safeParse({ parentId: UUID });
    expect(ok.success && ok.data.parentId).toBe(UUID);
    expect(listCategoriesQuerySchema.safeParse({ parentId: 'x' }).success).toBe(
      false,
    );
  });

  it('transforma root "true"/"false" em booleano', () => {
    const t = listCategoriesQuerySchema.safeParse({ root: 'true' });
    expect(t.success && t.data.root).toBe(true);
    const f = listCategoriesQuerySchema.safeParse({ root: 'false' });
    expect(f.success && f.data.root).toBe(false);
  });

  it('rejeita root fora de "true"/"false"', () => {
    expect(listCategoriesQuerySchema.safeParse({ root: 'sim' }).success).toBe(
      false,
    );
    expect(listCategoriesQuerySchema.safeParse({ root: '1' }).success).toBe(
      false,
    );
    expect(listCategoriesQuerySchema.safeParse({ root: true }).success).toBe(
      false,
    );
  });
});

describe('categoryIdSchema', () => {
  it('aceita uuid', () => {
    expect(categoryIdSchema.safeParse(UUID).success).toBe(true);
  });

  it('rejeita valores que não são uuid', () => {
    expect(categoryIdSchema.safeParse('123').success).toBe(false);
    expect(categoryIdSchema.safeParse('').success).toBe(false);
    expect(categoryIdSchema.safeParse(undefined).success).toBe(false);
  });
});
