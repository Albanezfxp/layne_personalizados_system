import { describe, expect, it } from 'vitest';
import {
  createNotificationSchema,
  idParamSchema,
  listNotificationsQuerySchema,
  markFailedSchema,
  notificationChannelSchema,
  notificationStatusSchema,
  notificationTypeSchema,
  updateNotificationSchema,
} from './notifications.schema.js';

describe('enums de notificação', () => {
  it('aceita valores válidos', () => {
    expect(notificationChannelSchema.safeParse('EMAIL').success).toBe(true);
    for (const t of [
      'PEDIDO_CONFIRMADO',
      'STATUS_ALTERADO',
      'ARTE_PARA_APROVAR',
    ])
      expect(notificationTypeSchema.safeParse(t).success).toBe(true);
    for (const s of ['PENDENTE', 'ENVIADO', 'FALHOU'])
      expect(notificationStatusSchema.safeParse(s).success).toBe(true);
  });

  it('rejeita valores inválidos com mensagem em pt-BR', () => {
    const c = notificationChannelSchema.safeParse('SMS');
    const t = notificationTypeSchema.safeParse('X');
    const s = notificationStatusSchema.safeParse('x');
    expect(c.success).toBe(false);
    expect(t.success).toBe(false);
    expect(s.success).toBe(false);
    expect(c.error?.issues[0].message).toBe('Canal inválido.');
    expect(t.error?.issues[0].message).toBe('Tipo de notificação inválido.');
    expect(s.error?.issues[0].message).toBe('Status de notificação inválido.');
  });
});

describe('createNotificationSchema', () => {
  const base = {
    orderId: 'o1',
    type: 'PEDIDO_CONFIRMADO',
    recipient: 'ana@exemplo.com',
    dedupeKey: 'confirmado:o1',
  };

  it('aceita o mínimo (orderId, type, recipient e dedupeKey) sem aplicar defaults', () => {
    const r = createNotificationSchema.safeParse(base);
    expect(r.success).toBe(true);
    expect(r.data).toEqual(base);
  });

  it('aceita payload completo e coage sentAt para Date', () => {
    const r = createNotificationSchema.safeParse({
      ...base,
      channel: 'EMAIL',
      status: 'ENVIADO',
      error: null,
      sentAt: '2026-01-02T03:04:05.000Z',
    });
    expect(r.success).toBe(true);
    expect(r.data?.sentAt).toBeInstanceOf(Date);
    expect(r.data?.sentAt?.toISOString()).toBe('2026-01-02T03:04:05.000Z');
  });

  it('aceita sentAt nulo e error string', () => {
    const r = createNotificationSchema.safeParse({
      ...base,
      sentAt: null,
      error: 'falha',
    });
    expect(r.success).toBe(true);
    expect(r.data?.sentAt).toBeNull();
    expect(r.data?.error).toBe('falha');
  });

  it('exige orderId', () => {
    const r = createNotificationSchema.safeParse({ type: 'STATUS_ALTERADO' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe('O pedido é obrigatório.');
  });

  it('rejeita orderId vazio', () => {
    const r = createNotificationSchema.safeParse({ ...base, orderId: '' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe('O pedido é obrigatório.');
  });

  it('exige type e rejeita type/channel/status inválidos', () => {
    expect(createNotificationSchema.safeParse({ orderId: 'o1' }).success).toBe(
      false,
    );
    expect(
      createNotificationSchema.safeParse({ ...base, type: 'X' }).success,
    ).toBe(false);
    expect(
      createNotificationSchema.safeParse({ ...base, channel: 'SMS' }).success,
    ).toBe(false);
    expect(
      createNotificationSchema.safeParse({ ...base, status: 'X' }).success,
    ).toBe(false);
  });

  it('rejeita sentAt inválido e error não string', () => {
    const d = createNotificationSchema.safeParse({
      ...base,
      sentAt: 'não é data',
    });
    expect(d.success).toBe(false);
    expect(d.error?.issues[0].message).toBe('Data de envio inválida.');
    const e = createNotificationSchema.safeParse({ ...base, error: 123 });
    expect(e.success).toBe(false);
    expect(e.error?.issues[0].message).toBe('Erro inválido.');
  });
});

describe('updateNotificationSchema', () => {
  it('aceita objeto vazio (tudo opcional)', () => {
    const r = updateNotificationSchema.safeParse({});
    expect(r.success).toBe(true);
    expect(r.data).toEqual({});
  });

  it('aceita atualização parcial', () => {
    const r = updateNotificationSchema.safeParse({ status: 'FALHOU' });
    expect(r.success).toBe(true);
    expect(r.data).toEqual({ status: 'FALHOU' });
  });

  it('continua validando os campos informados', () => {
    expect(updateNotificationSchema.safeParse({ orderId: '' }).success).toBe(
      false,
    );
    expect(updateNotificationSchema.safeParse({ type: 'X' }).success).toBe(
      false,
    );
  });
});

describe('listNotificationsQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listNotificationsQuerySchema.safeParse({});
    expect(r.success).toBe(true);
    expect(r.data).toEqual({ page: 1, limit: 20 });
  });

  it('coage page/limit de string e aceita filtros', () => {
    const r = listNotificationsQuerySchema.safeParse({
      page: '3',
      limit: '50',
      orderId: 'o1',
      status: 'PENDENTE',
      type: 'ARTE_PARA_APROVAR',
    });
    expect(r.success).toBe(true);
    expect(r.data).toEqual({
      page: 3,
      limit: 50,
      orderId: 'o1',
      status: 'PENDENTE',
      type: 'ARTE_PARA_APROVAR',
    });
  });

  it('rejeita page/limit fora dos limites', () => {
    expect(listNotificationsQuerySchema.safeParse({ page: '0' }).success).toBe(
      false,
    );
    expect(
      listNotificationsQuerySchema.safeParse({ limit: '101' }).success,
    ).toBe(false);
    expect(
      listNotificationsQuerySchema.safeParse({ limit: '1.5' }).success,
    ).toBe(false);
  });

  it('rejeita filtros inválidos', () => {
    expect(
      listNotificationsQuerySchema.safeParse({ status: 'X' }).success,
    ).toBe(false);
    expect(listNotificationsQuerySchema.safeParse({ type: 'X' }).success).toBe(
      false,
    );
    expect(
      listNotificationsQuerySchema.safeParse({ orderId: '' }).success,
    ).toBe(false);
  });
});

describe('markFailedSchema', () => {
  it('aceita error não vazio', () => {
    const r = markFailedSchema.safeParse({ error: 'SMTP fora' });
    expect(r.success).toBe(true);
    expect(r.data).toEqual({ error: 'SMTP fora' });
  });

  it('rejeita error vazio', () => {
    const r = markFailedSchema.safeParse({ error: '' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe(
      'A mensagem de erro é obrigatória.',
    );
  });

  it('rejeita error ausente ou não string', () => {
    const a = markFailedSchema.safeParse({});
    expect(a.success).toBe(false);
    expect(a.error?.issues[0].message).toBe(
      'A mensagem de erro é obrigatória.',
    );
    expect(markFailedSchema.safeParse({ error: 1 }).success).toBe(false);
    expect(markFailedSchema.safeParse({ error: null }).success).toBe(false);
  });
});

describe('idParamSchema', () => {
  it('aceita id não vazio', () => {
    expect(idParamSchema.safeParse('abc').success).toBe(true);
  });

  it('rejeita id vazio', () => {
    const r = idParamSchema.safeParse('');
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe('ID inválido.');
  });
});
