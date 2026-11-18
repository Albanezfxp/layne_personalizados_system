import { describe, expect, it } from 'vitest';
import {
  createPaymentSchema,
  listPaymentsQuerySchema,
  updatePaymentSchema,
} from './payments.schema.js';

const base = { orderId: 'o1', method: 'PIX', amount: 10 };

describe('createPaymentSchema', () => {
  it('aceita payload mínimo e normaliza amount para string', () => {
    const r = createPaymentSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.amount).toBe('10');
      expect(r.data.status).toBeUndefined();
      expect(r.data.gateway).toBeUndefined();
    }
  });

  it('aceita payload completo e converte pixExpiresAt em Date', () => {
    const r = createPaymentSchema.safeParse({
      ...base,
      gateway: 'mercadopago',
      externalId: 'ext-1',
      status: 'PENDENTE',
      pixCode: 'abc',
      pixExpiresAt: '2030-01-01T00:00:00.000Z',
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.pixExpiresAt).toEqual(new Date('2030-01-01T00:00:00.000Z'));
      expect(r.data.externalId).toBe('ext-1');
    }
  });

  it.each(['PIX', 'CREDITO', 'DEBITO', 'Á_VISTA'])('aceita method %s', (m) => {
    expect(createPaymentSchema.safeParse({ ...base, method: m }).success).toBe(
      true,
    );
  });

  it.each(['PENDENTE', 'PAGO', 'FALHOU', 'EXPIRADO', 'REEMBOLSADO'])(
    'aceita status %s',
    (s) => {
      expect(
        createPaymentSchema.safeParse({ ...base, status: s }).success,
      ).toBe(true);
    },
  );

  it('rejeita method e status inválidos', () => {
    expect(
      createPaymentSchema.safeParse({ ...base, method: 'BOLETO' }).success,
    ).toBe(false);
    expect(
      createPaymentSchema.safeParse({ ...base, status: 'XYZ' }).success,
    ).toBe(false);
  });

  it('exige orderId, method e amount', () => {
    expect(
      createPaymentSchema.safeParse({ method: 'PIX', amount: 1 }).success,
    ).toBe(false);
    expect(
      createPaymentSchema.safeParse({ orderId: 'o1', amount: 1 }).success,
    ).toBe(false);
    expect(
      createPaymentSchema.safeParse({ orderId: 'o1', method: 'PIX' }).success,
    ).toBe(false);
  });

  it('rejeita orderId vazio', () => {
    expect(
      createPaymentSchema.safeParse({ ...base, orderId: '' }).success,
    ).toBe(false);
  });

  describe('amount', () => {
    it('aceita string numérica com trim e decimais', () => {
      const r = createPaymentSchema.safeParse({ ...base, amount: ' 49.90 ' });
      expect(r.success).toBe(true);
      if (r.success) expect(r.data.amount).toBe('49.90');
    });

    it('aceita número decimal', () => {
      const r = createPaymentSchema.safeParse({ ...base, amount: 0.5 });
      expect(r.success).toBe(true);
      if (r.success) expect(r.data.amount).toBe('0.5');
    });

    it.each([0, -1, '0', '0.00'])('rejeita valor não positivo %j', (v) => {
      expect(
        createPaymentSchema.safeParse({ ...base, amount: v }).success,
      ).toBe(false);
    });

    it.each(['abc', '', '1,5', '-5', '1.', '.5', null])(
      'rejeita valor inválido %j',
      (v) => {
        expect(
          createPaymentSchema.safeParse({ ...base, amount: v }).success,
        ).toBe(false);
      },
    );
  });

  describe('campos opcionais', () => {
    it('externalId aceita null mas rejeita string vazia', () => {
      expect(
        createPaymentSchema.safeParse({ ...base, externalId: null }).success,
      ).toBe(true);
      expect(
        createPaymentSchema.safeParse({ ...base, externalId: '' }).success,
      ).toBe(false);
    });

    it('gateway rejeita string vazia', () => {
      expect(
        createPaymentSchema.safeParse({ ...base, gateway: '' }).success,
      ).toBe(false);
    });

    it('pixCode aceita null', () => {
      expect(
        createPaymentSchema.safeParse({ ...base, pixCode: null }).success,
      ).toBe(true);
    });

    it('pixExpiresAt aceita null e rejeita data inválida', () => {
      expect(
        createPaymentSchema.safeParse({ ...base, pixExpiresAt: null }).success,
      ).toBe(true);
      expect(
        createPaymentSchema.safeParse({ ...base, pixExpiresAt: 'ontem' })
          .success,
      ).toBe(false);
    });
  });

  it('descarta webhookPayload e paidAt no create', () => {
    const r = createPaymentSchema.safeParse({
      ...base,
      webhookPayload: { a: 1 },
      paidAt: '2030-01-01',
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).not.toHaveProperty('webhookPayload');
      expect(r.data).not.toHaveProperty('paidAt');
    }
  });
});

describe('updatePaymentSchema', () => {
  it('aceita objeto vazio (update parcial)', () => {
    const r = updatePaymentSchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({});
  });

  it('aceita apenas um campo', () => {
    const r = updatePaymentSchema.safeParse({ status: 'PAGO' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ status: 'PAGO' });
  });

  it('mantém as regras dos campos presentes', () => {
    expect(updatePaymentSchema.safeParse({ amount: 0 }).success).toBe(false);
    expect(updatePaymentSchema.safeParse({ method: 'BOLETO' }).success).toBe(
      false,
    );
    expect(updatePaymentSchema.safeParse({ orderId: '' }).success).toBe(false);
    const r = updatePaymentSchema.safeParse({ amount: '12.5' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.amount).toBe('12.5');
  });

  it('aceita webhookPayload como JSON (objeto, array, primitivo)', () => {
    for (const v of [{ a: 1, b: [1, 2] }, [1, 2], 'texto', 5, true]) {
      const r = updatePaymentSchema.safeParse({ webhookPayload: v });
      expect(r.success).toBe(true);
      if (r.success) expect(r.data.webhookPayload).toEqual(v);
    }
  });

  it('webhookPayload null é aceito (limpa o campo)', () => {
    const r = updatePaymentSchema.safeParse({ webhookPayload: null });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.webhookPayload).toBeNull();
  });

  it('paidAt converte para Date, aceita null e rejeita inválida', () => {
    const ok = updatePaymentSchema.safeParse({
      paidAt: '2030-01-01T00:00:00.000Z',
    });
    expect(ok.success).toBe(true);
    if (ok.success)
      expect(ok.data.paidAt).toEqual(new Date('2030-01-01T00:00:00.000Z'));
    expect(updatePaymentSchema.safeParse({ paidAt: null }).success).toBe(true);
    expect(updatePaymentSchema.safeParse({ paidAt: 'xx' }).success).toBe(false);
  });
});

describe('listPaymentsQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listPaymentsQuerySchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ page: 1, limit: 20 });
  });

  it('converte page/limit de string e aceita filtros', () => {
    const r = listPaymentsQuerySchema.safeParse({
      page: '2',
      limit: '5',
      orderId: 'o1',
      status: 'PAGO',
      method: 'Á_VISTA',
    });
    expect(r.success).toBe(true);
    if (r.success)
      expect(r.data).toEqual({
        page: 2,
        limit: 5,
        orderId: 'o1',
        status: 'PAGO',
        method: 'Á_VISTA',
      });
  });

  it('rejeita status, method, orderId e paginação inválidos', () => {
    expect(listPaymentsQuerySchema.safeParse({ status: 'X' }).success).toBe(
      false,
    );
    expect(listPaymentsQuerySchema.safeParse({ method: 'X' }).success).toBe(
      false,
    );
    expect(listPaymentsQuerySchema.safeParse({ orderId: '' }).success).toBe(
      false,
    );
    expect(listPaymentsQuerySchema.safeParse({ page: 0 }).success).toBe(false);
    expect(listPaymentsQuerySchema.safeParse({ limit: 101 }).success).toBe(
      false,
    );
  });
});
