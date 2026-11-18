import { describe, expect, it } from 'vitest';
import {
  createOrderStatusHistorySchema as create,
  listOrderStatusHistoryQuerySchema as list,
  orderStatusSchema,
} from './order-status-history.schema.js';

describe('orderStatusSchema', () => {
  it.each([
    'RECEBIDO',
    'AGUARDANDO_APROVACAO',
    'EM_PRODUCAO',
    'PRONTO',
    'ENTREGUE',
  ])('aceita %s', (s) => {
    expect(orderStatusSchema.safeParse(s).success).toBe(true);
  });

  it('rejeita valor fora do enum com mensagem', () => {
    const r = orderStatusSchema.safeParse('CANCELADO');
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('Status inválido.');
  });
});

describe('createOrderStatusHistorySchema', () => {
  it('aceita payload mínimo (orderId + toStatus)', () => {
    const r = create.safeParse({ orderId: 'o1', toStatus: 'PRONTO' });
    expect(r.success).toBe(true);
  });

  it('aceita payload completo', () => {
    const r = create.safeParse({
      orderId: 'o1',
      fromStatus: 'RECEBIDO',
      toStatus: 'EM_PRODUCAO',
      changedBy: 'admin',
    });
    expect(r.success).toBe(true);
  });

  it('aceita fromStatus e changedBy nulos', () => {
    const r = create.safeParse({
      orderId: 'o1',
      fromStatus: null,
      toStatus: 'RECEBIDO',
      changedBy: null,
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.fromStatus).toBeNull();
      expect(r.data.changedBy).toBeNull();
    }
  });

  it('rejeita sem toStatus', () => {
    expect(create.safeParse({ orderId: 'o1' }).success).toBe(false);
  });

  it('rejeita toStatus inválido', () => {
    expect(create.safeParse({ orderId: 'o1', toStatus: 'XYZ' }).success).toBe(
      false,
    );
  });

  it('rejeita fromStatus inválido', () => {
    expect(
      create.safeParse({
        orderId: 'o1',
        fromStatus: 'XYZ',
        toStatus: 'PRONTO',
      }).success,
    ).toBe(false);
  });

  it('rejeita sem orderId', () => {
    const r = create.safeParse({ toStatus: 'PRONTO' });
    expect(r.success).toBe(false);
    if (!r.success)
      expect(r.error.issues[0].message).toBe('orderId é obrigatório.');
  });

  it('rejeita orderId vazio', () => {
    const r = create.safeParse({ orderId: '', toStatus: 'PRONTO' });
    expect(r.success).toBe(false);
    if (!r.success)
      expect(r.error.issues[0].message).toBe('orderId é obrigatório.');
  });

  it('rejeita changedBy vazio ou não textual', () => {
    expect(
      create.safeParse({ orderId: 'o1', toStatus: 'PRONTO', changedBy: '' })
        .success,
    ).toBe(false);
    expect(
      create.safeParse({ orderId: 'o1', toStatus: 'PRONTO', changedBy: 1 })
        .success,
    ).toBe(false);
  });

  it('descarta campos desconhecidos (id/createdAt)', () => {
    const r = create.safeParse({
      orderId: 'o1',
      toStatus: 'PRONTO',
      id: 'x',
      createdAt: '2020-01-01',
    });
    expect(r.success).toBe(true);
    if (r.success)
      expect(r.data).toEqual({ orderId: 'o1', toStatus: 'PRONTO' });
  });
});

describe('listOrderStatusHistoryQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = list.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ page: 1, limit: 20 });
  });

  it('converte page/limit de string e aceita orderId', () => {
    const r = list.safeParse({ orderId: 'o1', page: '2', limit: '50' });
    expect(r.success).toBe(true);
    if (r.success)
      expect(r.data).toEqual({ orderId: 'o1', page: 2, limit: 50 });
  });

  it('rejeita orderId vazio', () => {
    expect(list.safeParse({ orderId: '' }).success).toBe(false);
  });

  it('rejeita page/limit fora dos limites', () => {
    expect(list.safeParse({ page: '0' }).success).toBe(false);
    expect(list.safeParse({ limit: '0' }).success).toBe(false);
    expect(list.safeParse({ limit: '101' }).success).toBe(false);
    expect(list.safeParse({ page: '1.5' }).success).toBe(false);
    expect(list.safeParse({ page: 'abc' }).success).toBe(false);
  });
});
