import { describe, expect, it } from 'vitest';
import {
  createOrderItemSchema,
  listOrderItemsQuerySchema,
  updateOrderItemSchema,
} from './order-items.schema.js';

const valido = {
  orderId: 'o1',
  productName: 'Caneca',
  unitPrice: 10,
  quantity: 2,
};

describe('createOrderItemSchema', () => {
  it('aceita payload mínimo válido', () => {
    const r = createOrderItemSchema.safeParse(valido);
    expect(r.success).toBe(true);
  });

  it('aceita payload completo com variantId, variantName e totalPrice', () => {
    const r = createOrderItemSchema.safeParse({
      ...valido,
      variantId: 'v1',
      variantName: 'Branca',
      totalPrice: '20.00',
    });
    expect(r.success).toBe(true);
  });

  it.each(['orderId', 'productName', 'unitPrice', 'quantity'])(
    'rejeita quando %s está ausente',
    (campo) => {
      const { [campo]: _omit, ...resto } = valido as Record<string, unknown>;
      expect(createOrderItemSchema.safeParse(resto).success).toBe(false);
    },
  );

  it('rejeita orderId e productName vazios', () => {
    expect(
      createOrderItemSchema.safeParse({ ...valido, orderId: '' }).success,
    ).toBe(false);
    expect(
      createOrderItemSchema.safeParse({ ...valido, productName: '' }).success,
    ).toBe(false);
  });

  describe('variantId', () => {
    it('é opcional', () => {
      const r = createOrderItemSchema.safeParse(valido);
      expect(r.success && r.data.variantId).toBeUndefined();
    });

    it('aceita null', () => {
      const r = createOrderItemSchema.safeParse({ ...valido, variantId: null });
      expect(r.success).toBe(true);
      expect(r.success && r.data.variantId).toBeNull();
    });

    it('rejeita string vazia', () => {
      const r = createOrderItemSchema.safeParse({ ...valido, variantId: '' });
      expect(r.success).toBe(false);
    });
  });

  it('variantName aceita null e ausente', () => {
    expect(
      createOrderItemSchema.safeParse({ ...valido, variantName: null }).success,
    ).toBe(true);
    expect(createOrderItemSchema.safeParse(valido).success).toBe(true);
  });

  describe('quantity', () => {
    it('aceita inteiro >= 1', () => {
      expect(
        createOrderItemSchema.safeParse({ ...valido, quantity: 1 }).success,
      ).toBe(true);
    });

    it.each([0, -1, 1.5])('rejeita %s', (quantity) => {
      expect(
        createOrderItemSchema.safeParse({ ...valido, quantity }).success,
      ).toBe(false);
    });

    it('rejeita string numérica', () => {
      expect(
        createOrderItemSchema.safeParse({ ...valido, quantity: '2' }).success,
      ).toBe(false);
    });
  });

  describe('unitPrice', () => {
    it.each([0, 10, 12.5, '12.50', '0', '7', '3.5'])('aceita %s', (v) => {
      expect(
        createOrderItemSchema.safeParse({ ...valido, unitPrice: v }).success,
      ).toBe(true);
    });

    it.each([-1, -0.01, '-5', '12.345', '1,50', 'abc', '', '.5', ' 10'])(
      'rejeita %s',
      (v) => {
        expect(
          createOrderItemSchema.safeParse({ ...valido, unitPrice: v }).success,
        ).toBe(false);
      },
    );

    it('rejeita null e boolean', () => {
      expect(
        createOrderItemSchema.safeParse({ ...valido, unitPrice: null }).success,
      ).toBe(false);
      expect(
        createOrderItemSchema.safeParse({ ...valido, unitPrice: true }).success,
      ).toBe(false);
    });

    it('mantém o valor sem normalizar (número continua número, string continua string)', () => {
      const a = createOrderItemSchema.safeParse({ ...valido, unitPrice: 12.5 });
      const b = createOrderItemSchema.safeParse({
        ...valido,
        unitPrice: '12.50',
      });
      expect(a.success && a.data.unitPrice).toBe(12.5);
      expect(b.success && b.data.unitPrice).toBe('12.50');
    });
  });

  describe('totalPrice', () => {
    it('é opcional', () => {
      const r = createOrderItemSchema.safeParse(valido);
      expect(r.success && r.data.totalPrice).toBeUndefined();
    });

    it('aceita 0 e string com 2 casas', () => {
      expect(
        createOrderItemSchema.safeParse({ ...valido, totalPrice: 0 }).success,
      ).toBe(true);
      expect(
        createOrderItemSchema.safeParse({ ...valido, totalPrice: '59.70' })
          .success,
      ).toBe(true);
    });

    it.each([-1, '-1', '1.234', 'x'])('rejeita %s', (v) => {
      expect(
        createOrderItemSchema.safeParse({ ...valido, totalPrice: v }).success,
      ).toBe(false);
    });
  });

  it('mensagens de erro em pt-BR para campos inválidos', () => {
    const r = createOrderItemSchema.safeParse({ ...valido, quantity: 0 });
    expect(!r.success && r.error.issues[0].message).toBe(
      'quantity deve ser no mínimo 1',
    );
  });
});

describe('updateOrderItemSchema', () => {
  it('aceita objeto vazio', () => {
    expect(updateOrderItemSchema.safeParse({}).success).toBe(true);
  });

  it('aceita atualização parcial de um único campo', () => {
    expect(updateOrderItemSchema.safeParse({ quantity: 5 }).success).toBe(true);
    expect(updateOrderItemSchema.safeParse({ unitPrice: '9.90' }).success).toBe(
      true,
    );
    expect(updateOrderItemSchema.safeParse({ variantId: null }).success).toBe(
      true,
    );
  });

  it('não preenche defaults para campos omitidos', () => {
    const r = updateOrderItemSchema.safeParse({ productName: 'X' });
    expect(r.success && r.data).toEqual({ productName: 'X' });
  });

  it('mantém as validações dos campos informados', () => {
    expect(updateOrderItemSchema.safeParse({ quantity: 0 }).success).toBe(
      false,
    );
    expect(updateOrderItemSchema.safeParse({ quantity: 1.5 }).success).toBe(
      false,
    );
    expect(updateOrderItemSchema.safeParse({ unitPrice: -1 }).success).toBe(
      false,
    );
    expect(
      updateOrderItemSchema.safeParse({ totalPrice: '1.234' }).success,
    ).toBe(false);
    expect(updateOrderItemSchema.safeParse({ orderId: '' }).success).toBe(
      false,
    );
    expect(updateOrderItemSchema.safeParse({ productName: '' }).success).toBe(
      false,
    );
  });
});

describe('listOrderItemsQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listOrderItemsQuerySchema.safeParse({});
    expect(r.success && r.data).toEqual({ page: 1, limit: 20 });
  });

  it('converte page e limit de string para número', () => {
    const r = listOrderItemsQuerySchema.safeParse({ page: '2', limit: '50' });
    expect(r.success && r.data).toMatchObject({ page: 2, limit: 50 });
  });

  it('aceita filtros orderId e variantId', () => {
    const r = listOrderItemsQuerySchema.safeParse({
      orderId: 'o1',
      variantId: 'v1',
    });
    expect(r.success && r.data).toMatchObject({
      orderId: 'o1',
      variantId: 'v1',
    });
  });

  it('rejeita filtros vazios', () => {
    expect(listOrderItemsQuerySchema.safeParse({ orderId: '' }).success).toBe(
      false,
    );
    expect(listOrderItemsQuerySchema.safeParse({ variantId: '' }).success).toBe(
      false,
    );
  });

  it.each([{ page: '0' }, { limit: '0' }, { limit: '101' }, { page: '1.5' }])(
    'rejeita paginação inválida %o',
    (q) => {
      expect(listOrderItemsQuerySchema.safeParse(q).success).toBe(false);
    },
  );
});
