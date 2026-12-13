import { describe, expect, it } from 'vitest';
import {
  createProductSchema,
  idParamSchema,
  listProductsQuerySchema,
  slugParamSchema,
  updateProductSchema,
} from './products.schema.js';

const valid = {
  name: 'Caneca',
  basePrice: 29.9,
  categoryId: 'c1',
  artKey: 'caneca',
};

describe('createProductSchema', () => {
  it('aceita o payload mínimo e converte basePrice para string', () => {
    const r = createProductSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.basePrice).toBe('29.9');
      expect(r.data.slug).toBeUndefined();
      expect(r.data.active).toBeUndefined();
      expect(r.data.isCustomizable).toBeUndefined();
    }
  });

  it('aceita payload completo', () => {
    const r = createProductSchema.safeParse({
      ...valid,
      slug: 'caneca-termica',
      description: 'Uma caneca',
      active: false,
      isCustomizable: true,
      externalCode: 'EXT-1',
    });
    expect(r.success).toBe(true);
  });

  describe('name', () => {
    it('faz trim', () => {
      const r = createProductSchema.safeParse({ ...valid, name: '  Caneca  ' });
      expect(r.success && r.data.name).toBe('Caneca');
    });

    it('rejeita ausente, vazio e só espaços', () => {
      expect(
        createProductSchema.safeParse({ basePrice: 1, categoryId: 'c' })
          .success,
      ).toBe(false);
      expect(
        createProductSchema.safeParse({ ...valid, name: '' }).success,
      ).toBe(false);
      expect(
        createProductSchema.safeParse({ ...valid, name: '   ' }).success,
      ).toBe(false);
    });

    it('rejeita acima de 200 caracteres e aceita exatamente 200', () => {
      expect(
        createProductSchema.safeParse({ ...valid, name: 'a'.repeat(201) })
          .success,
      ).toBe(false);
      expect(
        createProductSchema.safeParse({ ...valid, name: 'a'.repeat(200) })
          .success,
      ).toBe(true);
    });

    it('mensagem de obrigatório', () => {
      const r = createProductSchema.safeParse({
        basePrice: 1,
        categoryId: 'c',
      });
      expect(!r.success && r.error.issues[0].message).toBe(
        'O nome é obrigatório',
      );
    });
  });

  describe('campos de apresentação', () => {
    it('exige artKey no formato de slug', () => {
      const { artKey: _omit, ...semArte } = valid;
      expect(createProductSchema.safeParse(semArte).success).toBe(false);
      expect(
        createProductSchema.safeParse({ ...valid, artKey: 'Caneca Grande' })
          .success,
      ).toBe(false);
      expect(
        createProductSchema.safeParse({ ...valid, artKey: 'copo-long' })
          .success,
      ).toBe(true);
    });

    it('aceita capacidade, destaque, rótulo da variação e posição', () => {
      const r = createProductSchema.safeParse({
        ...valid,
        capacity: '325 ml',
        highlight: 'MAIS_VENDIDO',
        variantLabel: 'Modelo do celular',
        position: 3,
      });
      expect(r.success).toBe(true);
    });

    it('rejeita destaque desconhecido e posição negativa', () => {
      expect(
        createProductSchema.safeParse({ ...valid, highlight: 'PROMO' }).success,
      ).toBe(false);
      expect(
        createProductSchema.safeParse({ ...valid, position: -1 }).success,
      ).toBe(false);
    });
  });

  describe('slug', () => {
    it.each(['caneca', 'caneca-termica-325ml', 'a1-b2'])(
      'aceita %s',
      (slug) => {
        expect(createProductSchema.safeParse({ ...valid, slug }).success).toBe(
          true,
        );
      },
    );

    it.each([
      'Caneca',
      'caneca termica',
      '-caneca',
      'caneca-',
      'caneca--x',
      'canéca',
      'a_b',
      '',
    ])('rejeita "%s"', (slug) => {
      expect(createProductSchema.safeParse({ ...valid, slug }).success).toBe(
        false,
      );
    });

    it('rejeita acima de 200 caracteres', () => {
      expect(
        createProductSchema.safeParse({ ...valid, slug: 'a'.repeat(201) })
          .success,
      ).toBe(false);
    });
  });

  describe('basePrice', () => {
    it('aceita zero', () => {
      const r = createProductSchema.safeParse({ ...valid, basePrice: 0 });
      expect(r.success && r.data.basePrice).toBe('0');
    });

    it('aceita string numérica e mantém a string', () => {
      const r = createProductSchema.safeParse({ ...valid, basePrice: '49.90' });
      expect(r.success && r.data.basePrice).toBe('49.90');
    });

    it('faz trim em string numérica', () => {
      const r = createProductSchema.safeParse({ ...valid, basePrice: ' 10 ' });
      expect(r.success && r.data.basePrice).toBe('10');
    });

    it('rejeita negativo (número e string)', () => {
      const a = createProductSchema.safeParse({ ...valid, basePrice: -1 });
      const b = createProductSchema.safeParse({ ...valid, basePrice: '-0.01' });
      expect(a.success).toBe(false);
      expect(b.success).toBe(false);
      expect(!a.success && a.error.issues[0].message).toBe(
        'O valor não pode ser negativo',
      );
    });

    it.each(['abc', '', '   ', NaN, Infinity])('rejeita %s', (basePrice) => {
      expect(
        createProductSchema.safeParse({ ...valid, basePrice }).success,
      ).toBe(false);
    });

    it('rejeita ausente, null e boolean', () => {
      expect(
        createProductSchema.safeParse({ name: 'a', categoryId: 'c' }).success,
      ).toBe(false);
      expect(
        createProductSchema.safeParse({ ...valid, basePrice: null }).success,
      ).toBe(false);
      expect(
        createProductSchema.safeParse({ ...valid, basePrice: true }).success,
      ).toBe(false);
    });
  });

  describe('categoryId', () => {
    it('rejeita ausente ou vazio', () => {
      const a = createProductSchema.safeParse({
        name: 'a',
        basePrice: 1,
        artKey: 'caneca',
      });
      expect(a.success).toBe(false);
      expect(!a.success && a.error.issues[0].message).toBe(
        'A categoria é obrigatória',
      );
      expect(
        createProductSchema.safeParse({ ...valid, categoryId: '' }).success,
      ).toBe(false);
    });
  });

  describe('description e externalCode', () => {
    it('aceitam null e undefined', () => {
      expect(
        createProductSchema.safeParse({
          ...valid,
          description: null,
          externalCode: null,
        }).success,
      ).toBe(true);
    });

    it('fazem trim', () => {
      const r = createProductSchema.safeParse({
        ...valid,
        description: '  d  ',
        externalCode: '  X1  ',
      });
      expect(r.success && r.data.description).toBe('d');
      expect(r.success && r.data.externalCode).toBe('X1');
    });

    it('externalCode rejeita vazio e acima de 100', () => {
      expect(
        createProductSchema.safeParse({ ...valid, externalCode: '' }).success,
      ).toBe(false);
      expect(
        createProductSchema.safeParse({
          ...valid,
          externalCode: 'a'.repeat(101),
        }).success,
      ).toBe(false);
    });
  });

  describe('active e isCustomizable', () => {
    it('aceitam booleanos', () => {
      const r = createProductSchema.safeParse({
        ...valid,
        active: false,
        isCustomizable: false,
      });
      expect(r.success && r.data.active).toBe(false);
      expect(r.success && r.data.isCustomizable).toBe(false);
    });

    it('rejeitam strings no body', () => {
      expect(
        createProductSchema.safeParse({ ...valid, active: 'true' }).success,
      ).toBe(false);
      expect(
        createProductSchema.safeParse({ ...valid, isCustomizable: 'false' })
          .success,
      ).toBe(false);
    });
  });
});

describe('updateProductSchema', () => {
  it('aceita objeto vazio', () => {
    expect(updateProductSchema.safeParse({}).success).toBe(true);
  });

  it('aceita um único campo', () => {
    const r = updateProductSchema.safeParse({ basePrice: 10 });
    expect(r.success && r.data).toEqual({ basePrice: '10' });
  });

  it('continua validando os campos informados', () => {
    expect(updateProductSchema.safeParse({ name: '' }).success).toBe(false);
    expect(updateProductSchema.safeParse({ basePrice: -5 }).success).toBe(
      false,
    );
    expect(updateProductSchema.safeParse({ slug: 'Inválido' }).success).toBe(
      false,
    );
  });

  it('aceita null para description e externalCode', () => {
    const r = updateProductSchema.safeParse({
      description: null,
      externalCode: null,
    });
    expect(r.success).toBe(true);
  });
});

describe('listProductsQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listProductsQuerySchema.safeParse({});
    expect(r.success && r.data).toEqual({ page: 1, limit: 20 });
  });

  it('converte page/limit de string', () => {
    const r = listProductsQuerySchema.safeParse({ page: '2', limit: '50' });
    expect(r.success && r.data.page).toBe(2);
    expect(r.success && r.data.limit).toBe(50);
  });

  it('rejeita page < 1, limit > 100 e não inteiros', () => {
    expect(listProductsQuerySchema.safeParse({ page: '0' }).success).toBe(
      false,
    );
    expect(listProductsQuerySchema.safeParse({ limit: '101' }).success).toBe(
      false,
    );
    expect(listProductsQuerySchema.safeParse({ page: '1.5' }).success).toBe(
      false,
    );
  });

  it('converte "true"/"false" em boolean para active e isCustomizable', () => {
    const a = listProductsQuerySchema.safeParse({
      active: 'true',
      isCustomizable: 'false',
    });
    expect(a.success && a.data.active).toBe(true);
    expect(a.success && a.data.isCustomizable).toBe(false);
    const b = listProductsQuerySchema.safeParse({ active: 'false' });
    expect(b.success && b.data.active).toBe(false);
  });

  it('rejeita valores booleanos inválidos', () => {
    const r = listProductsQuerySchema.safeParse({ active: 'sim' });
    expect(r.success).toBe(false);
    expect(!r.success && r.error.issues[0].message).toBe(
      'Use "true" ou "false"',
    );
    expect(listProductsQuerySchema.safeParse({ active: '1' }).success).toBe(
      false,
    );
    expect(
      listProductsQuerySchema.safeParse({ isCustomizable: 'TRUE' }).success,
    ).toBe(false);
  });

  it('q faz trim e rejeita vazio', () => {
    const r = listProductsQuerySchema.safeParse({ q: '  caneca ' });
    expect(r.success && r.data.q).toBe('caneca');
    expect(listProductsQuerySchema.safeParse({ q: '   ' }).success).toBe(false);
  });

  it('categoryId aceita string e rejeita vazio', () => {
    const r = listProductsQuerySchema.safeParse({ categoryId: 'c1' });
    expect(r.success && r.data.categoryId).toBe('c1');
    expect(listProductsQuerySchema.safeParse({ categoryId: '' }).success).toBe(
      false,
    );
  });
});

describe('idParamSchema e slugParamSchema', () => {
  it('aceitam strings não vazias', () => {
    expect(idParamSchema.safeParse('abc').success).toBe(true);
    expect(slugParamSchema.safeParse('caneca').success).toBe(true);
  });

  it('rejeitam vazio com mensagem própria', () => {
    const a = idParamSchema.safeParse('');
    const b = slugParamSchema.safeParse('');
    expect(!a.success && a.error.issues[0].message).toBe('ID inválido');
    expect(!b.success && b.error.issues[0].message).toBe('Slug inválido');
  });
});
