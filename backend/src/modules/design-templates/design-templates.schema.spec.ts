import { describe, expect, it } from 'vitest';
import {
  createDesignTemplateSchema,
  listDesignTemplatesQuerySchema,
  updateDesignTemplateSchema,
} from './design-templates.schema.js';

const valido = {
  productId: 'p1',
  name: 'Frente',
  baseImageUrl: 'https://x/img.png',
  printX: 0,
  printY: 0,
  printWidth: 100,
  printHeight: 100,
  printWidthMm: 200,
  printHeightMm: 200,
};

describe('createDesignTemplateSchema', () => {
  it('aceita payload válido e aplica minDpi padrão 150', () => {
    const r = createDesignTemplateSchema.safeParse(valido);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.minDpi).toBe(150);
  });

  it('mantém minDpi informado', () => {
    const r = createDesignTemplateSchema.safeParse({ ...valido, minDpi: 300 });
    expect(r.success && r.data.minDpi).toBe(300);
  });

  it.each(['productId', 'name'])(
    'rejeita %s ausente',
    (campo) => {
      const { [campo]: _omit, ...resto } = valido as Record<string, unknown>;
      expect(createDesignTemplateSchema.safeParse(resto).success).toBe(false);
    },
  );

  it('aceita template sem baseImageUrl (usa a silhueta do front)', () => {
    const { baseImageUrl: _omit, ...resto } = valido;
    expect(createDesignTemplateSchema.safeParse(resto).success).toBe(true);
    expect(
      createDesignTemplateSchema.safeParse({ ...resto, baseImageUrl: null })
        .success,
    ).toBe(true);
  });

  it('aplica os defaults de viewBox (160 x 160) e idealDpi (300)', () => {
    const r = createDesignTemplateSchema.safeParse(valido);
    expect(r.success && r.data).toMatchObject({
      viewBoxWidth: 160,
      viewBoxHeight: 160,
      idealDpi: 300,
    });
  });

  it.each(['productId', 'name', 'baseImageUrl'])(
    'rejeita %s vazio',
    (campo) => {
      expect(
        createDesignTemplateSchema.safeParse({ ...valido, [campo]: '' })
          .success,
      ).toBe(false);
    },
  );

  it.each(['printWidth', 'printHeight', 'printWidthMm', 'printHeightMm'])(
    'rejeita %s ausente, zero, negativo ou fracionado',
    (campo) => {
      const { [campo]: _omit, ...resto } = valido as Record<string, unknown>;
      expect(createDesignTemplateSchema.safeParse(resto).success).toBe(false);
      for (const v of [0, -1, 1.5, '10']) {
        expect(
          createDesignTemplateSchema.safeParse({ ...valido, [campo]: v })
            .success,
        ).toBe(false);
      }
    },
  );

  it.each(['printX', 'printY'])('%s aceita 0 e rejeita negativo', (campo) => {
    expect(
      createDesignTemplateSchema.safeParse({ ...valido, [campo]: 0 }).success,
    ).toBe(true);
    expect(
      createDesignTemplateSchema.safeParse({ ...valido, [campo]: -1 }).success,
    ).toBe(false);
  });

  it.each(['printX', 'printY'])('%s rejeita fracionado', (campo) => {
    expect(
      createDesignTemplateSchema.safeParse({ ...valido, [campo]: 1.5 }).success,
    ).toBe(false);
  });

  it.each([0, -150, 72.5])('rejeita minDpi inválido (%s)', (v) => {
    expect(
      createDesignTemplateSchema.safeParse({ ...valido, minDpi: v }).success,
    ).toBe(false);
  });

  it('retorna mensagem em pt-BR para campo negativo', () => {
    const r = createDesignTemplateSchema.safeParse({ ...valido, printX: -1 });
    expect(!r.success && r.error.issues[0].message).toBe(
      'printX não pode ser negativo',
    );
  });
});

describe('updateDesignTemplateSchema', () => {
  it('aceita objeto vazio e não injeta minDpi', () => {
    const r = updateDesignTemplateSchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).toEqual({});
      expect('minDpi' in r.data).toBe(false);
    }
  });

  it('aceita atualização parcial', () => {
    const r = updateDesignTemplateSchema.safeParse({ name: 'Novo', printX: 5 });
    expect(r.success && r.data).toEqual({ name: 'Novo', printX: 5 });
  });

  it('mantém as validações dos campos informados', () => {
    expect(
      updateDesignTemplateSchema.safeParse({ printWidth: 0 }).success,
    ).toBe(false);
    expect(updateDesignTemplateSchema.safeParse({ printX: -1 }).success).toBe(
      false,
    );
    expect(updateDesignTemplateSchema.safeParse({ name: '' }).success).toBe(
      false,
    );
    expect(updateDesignTemplateSchema.safeParse({ minDpi: 0 }).success).toBe(
      false,
    );
  });
});

describe('listDesignTemplatesQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listDesignTemplatesQuerySchema.safeParse({});
    expect(r.success && r.data).toEqual({ page: 1, limit: 20 });
  });

  it('converte page/limit e aceita productId', () => {
    const r = listDesignTemplatesQuerySchema.safeParse({
      page: '2',
      limit: '5',
      productId: 'p1',
    });
    expect(r.success && r.data).toEqual({ page: 2, limit: 5, productId: 'p1' });
  });

  it('rejeita productId vazio, page 0 e limit acima de 100', () => {
    expect(
      listDesignTemplatesQuerySchema.safeParse({ productId: '' }).success,
    ).toBe(false);
    expect(listDesignTemplatesQuerySchema.safeParse({ page: 0 }).success).toBe(
      false,
    );
    expect(
      listDesignTemplatesQuerySchema.safeParse({ limit: 101 }).success,
    ).toBe(false);
  });
});
