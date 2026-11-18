import { describe, expect, it } from 'vitest';
import {
  createItemCustomizationSchema,
  idParamSchema,
  listItemCustomizationsQuerySchema,
  updateItemCustomizationSchema,
} from './item-customizations.schema.js';

const base = { orderItemId: 'oi1', mode: 'EDITOR_2D' };

describe('createItemCustomizationSchema', () => {
  it('aceita o mínimo e aplica wantsArtApproval=false por padrão', () => {
    const r = createItemCustomizationSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.wantsArtApproval).toBe(false);
      expect(r.data.designJson).toBeUndefined();
    }
  });

  it('aceita todos os campos opcionais', () => {
    const r = createItemCustomizationSchema.safeParse({
      ...base,
      text: 'Oi',
      notes: 'obs',
      positioningNotes: 'centro',
      wantsArtApproval: true,
      designJson: { layers: [1, 'a', true, null, { x: [] }] },
    });
    expect(r.success).toBe(true);
  });

  it('aceita text, notes e positioningNotes nulos', () => {
    const r = createItemCustomizationSchema.safeParse({
      ...base,
      text: null,
      notes: null,
      positioningNotes: null,
    });
    expect(r.success).toBe(true);
  });

  it('rejeita orderItemId ausente ou vazio', () => {
    expect(
      createItemCustomizationSchema.safeParse({ mode: 'EDITOR_2D' }).success,
    ).toBe(false);
    const r = createItemCustomizationSchema.safeParse({
      ...base,
      orderItemId: '',
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0].message).toBe('O item do pedido é obrigatório');
    }
  });

  it('rejeita mode ausente ou inválido com mensagem em pt-BR', () => {
    expect(
      createItemCustomizationSchema.safeParse({ orderItemId: 'oi1' }).success,
    ).toBe(false);
    const r = createItemCustomizationSchema.safeParse({
      ...base,
      mode: 'OUTRO',
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0].message).toContain(
        'Modo de personalização inválido',
      );
    }
  });

  it('rejeita tipos inválidos em text e wantsArtApproval', () => {
    expect(
      createItemCustomizationSchema.safeParse({ ...base, text: 1 }).success,
    ).toBe(false);
    expect(
      createItemCustomizationSchema.safeParse({
        ...base,
        wantsArtApproval: 'sim',
      }).success,
    ).toBe(false);
  });

  it('rejeita designJson que não é JSON válido', () => {
    expect(
      createItemCustomizationSchema.safeParse({
        ...base,
        designJson: { fn: undefined, x: () => 1 },
      }).success,
    ).toBe(false);
  });

  describe('regra de modo', () => {
    it('UPLOAD_SIMPLES com designJson é rejeitado no caminho designJson', () => {
      const r = createItemCustomizationSchema.safeParse({
        orderItemId: 'oi1',
        mode: 'UPLOAD_SIMPLES',
        designJson: { a: 1 },
      });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.error.issues[0].path).toEqual(['designJson']);
        expect(r.error.issues[0].message).toBe(
          'O modo UPLOAD_SIMPLES não permite designJson',
        );
      }
    });

    it('UPLOAD_SIMPLES sem designJson é aceito', () => {
      expect(
        createItemCustomizationSchema.safeParse({
          orderItemId: 'oi1',
          mode: 'UPLOAD_SIMPLES',
        }).success,
      ).toBe(true);
    });

    it('UPLOAD_SIMPLES com designJson null é aceito', () => {
      expect(
        createItemCustomizationSchema.safeParse({
          orderItemId: 'oi1',
          mode: 'UPLOAD_SIMPLES',
          designJson: null,
        }).success,
      ).toBe(true);
    });

    it('EDITOR_2D com designJson é aceito', () => {
      expect(
        createItemCustomizationSchema.safeParse({
          ...base,
          designJson: { a: 1 },
        }).success,
      ).toBe(true);
    });
  });
});

describe('updateItemCustomizationSchema', () => {
  it('aceita objeto vazio e não aplica default em wantsArtApproval', () => {
    const r = updateItemCustomizationSchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).toEqual({});
      expect('wantsArtApproval' in r.data).toBe(false);
    }
  });

  it('aceita update parcial de um único campo', () => {
    const r = updateItemCustomizationSchema.safeParse({ text: 'Novo' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ text: 'Novo' });
  });

  it('mantém wantsArtApproval=true e false quando informado', () => {
    const t = updateItemCustomizationSchema.safeParse({
      wantsArtApproval: true,
    });
    const f = updateItemCustomizationSchema.safeParse({
      wantsArtApproval: false,
    });
    expect(t.success && t.data.wantsArtApproval).toBe(true);
    expect(f.success && f.data.wantsArtApproval).toBe(false);
  });

  it('rejeita wantsArtApproval com tipo inválido', () => {
    expect(
      updateItemCustomizationSchema.safeParse({ wantsArtApproval: 'x' })
        .success,
    ).toBe(false);
  });

  it('rejeita mode inválido e orderItemId vazio', () => {
    expect(updateItemCustomizationSchema.safeParse({ mode: 'X' }).success).toBe(
      false,
    );
    expect(
      updateItemCustomizationSchema.safeParse({ orderItemId: '' }).success,
    ).toBe(false);
  });

  it('rejeita UPLOAD_SIMPLES com designJson no mesmo PATCH', () => {
    const r = updateItemCustomizationSchema.safeParse({
      mode: 'UPLOAD_SIMPLES',
      designJson: { a: 1 },
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0].path).toEqual(['designJson']);
    }
  });

  it('aceita UPLOAD_SIMPLES sozinho, com designJson null e EDITOR_2D com designJson', () => {
    expect(
      updateItemCustomizationSchema.safeParse({ mode: 'UPLOAD_SIMPLES' })
        .success,
    ).toBe(true);
    expect(
      updateItemCustomizationSchema.safeParse({
        mode: 'UPLOAD_SIMPLES',
        designJson: null,
      }).success,
    ).toBe(true);
    expect(
      updateItemCustomizationSchema.safeParse({
        mode: 'EDITOR_2D',
        designJson: { a: 1 },
      }).success,
    ).toBe(true);
  });

  it('designJson isolado (sem mode) passa no schema; o service valida o modo atual', () => {
    expect(
      updateItemCustomizationSchema.safeParse({ designJson: { a: 1 } }).success,
    ).toBe(true);
  });
});

describe('listItemCustomizationsQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listItemCustomizationsQuerySchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.page).toBe(1);
      expect(r.data.limit).toBe(20);
      expect(r.data.orderItemId).toBeUndefined();
    }
  });

  it('coage page/limit de string e aceita orderItemId', () => {
    const r = listItemCustomizationsQuerySchema.safeParse({
      page: '2',
      limit: '5',
      orderItemId: 'oi1',
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).toEqual({ page: 2, limit: 5, orderItemId: 'oi1' });
    }
  });

  it('rejeita orderItemId vazio, page 0 e limit acima de 100', () => {
    expect(
      listItemCustomizationsQuerySchema.safeParse({ orderItemId: '' }).success,
    ).toBe(false);
    expect(
      listItemCustomizationsQuerySchema.safeParse({ page: 0 }).success,
    ).toBe(false);
    expect(
      listItemCustomizationsQuerySchema.safeParse({ limit: 101 }).success,
    ).toBe(false);
  });
});

describe('idParamSchema', () => {
  it('aceita string não vazia', () => {
    expect(idParamSchema.safeParse('abc').success).toBe(true);
  });

  it('rejeita string vazia com mensagem em pt-BR', () => {
    const r = idParamSchema.safeParse('');
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0].message).toBe('Identificador inválido');
    }
  });
});
