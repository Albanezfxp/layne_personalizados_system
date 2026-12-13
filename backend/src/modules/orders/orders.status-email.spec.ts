import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import type { EmailDispatcherService } from '../emails/email-dispatcher.service.js';
import { settingsMock } from '../settings/settings.test-helpers.js';
import type { SettingsService } from '../settings/settings.service.js';
import { OrdersService } from './orders.service.js';

function setup(statusAtual = 'RECEBIDO') {
  const tx = {
    order: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'o1',
        status: statusAtual,
        paymentStatus: 'PAGO',
        customer: { email: 'ana@exemplo.com' },
      }),
      update: vi.fn().mockResolvedValue({ id: 'o1' }),
    },
    orderStatusHistory: { create: vi.fn().mockResolvedValue({ id: 'h1' }) },
    notification: { create: vi.fn().mockResolvedValue({ id: 'n1' }) },
  };
  const order: string[] = [];
  const prisma = {
    $transaction: vi.fn(async (cb: (t: typeof tx) => unknown) => {
      const r = await cb(tx);
      order.push('commit');
      return r;
    }),
  };
  const emails = {
    dispatch: vi.fn().mockImplementation(() => {
      order.push('dispatch');
      return Promise.resolve();
    }),
  };
  const service = new OrdersService(
    prisma as unknown as PrismaService,
    emails as unknown as EmailDispatcherService,
    {} as never,
    { emitir: vi.fn() } as never,
    settingsMock() as unknown as SettingsService,
    {} as never,
  );
  return { service, tx, emails, order };
}

describe('OrdersService.notifyReceived — e-mail de pedido recebido', () => {
  function setupRecebido(pedido: unknown) {
    const prisma = {
      order: { findUnique: vi.fn().mockResolvedValue(pedido) },
      notification: { upsert: vi.fn().mockResolvedValue({ id: 'n9' }) },
    };
    const emails = { dispatch: vi.fn().mockResolvedValue(undefined) };
    const service = new OrdersService(
      prisma as unknown as PrismaService,
      emails as unknown as EmailDispatcherService,
      {} as never,
      { emitir: vi.fn() } as never,
      settingsMock() as unknown as SettingsService,
      {} as never,
    );
    return { service, prisma, emails };
  }

  it('cria a notificação idempotente e envia', async () => {
    const { service, prisma, emails } = setupRecebido({
      id: 'o1',
      customer: { email: 'ana@exemplo.com' },
    });
    await service.notifyReceived('o1');

    expect(prisma.notification.upsert).toHaveBeenCalledWith({
      where: { dedupeKey: 'recebido:o1' },
      update: {},
      create: {
        orderId: 'o1',
        type: 'PEDIDO_CONFIRMADO',
        recipient: 'ana@exemplo.com',
        dedupeKey: 'recebido:o1',
      },
    });
    expect(emails.dispatch).toHaveBeenCalledWith('n9');
  });

  it('404 quando o pedido não existe', async () => {
    const { service, emails } = setupRecebido(null);
    await expect(service.notifyReceived('x')).rejects.toThrow(
      'Pedido não encontrado.',
    );
    expect(emails.dispatch).not.toHaveBeenCalled();
  });
});

describe('OrdersService.updateStatus — e-mail ao cliente', () => {
  it.each(['EM_PRODUCAO', 'PRONTO', 'ENTREGUE'])(
    'cria a notificação STATUS_ALTERADO para %s e a envia após o commit',
    async (status) => {
      const { service, tx, emails, order } = setup();
      await service.updateStatus('o1', { status } as never);

      expect(tx.notification.create).toHaveBeenCalledWith({
        data: {
          orderId: 'o1',
          type: 'STATUS_ALTERADO',
          toStatus: status,
          recipient: 'ana@exemplo.com',
          dedupeKey: 'status:h1',
        },
      });
      expect(emails.dispatch).toHaveBeenCalledWith('n1');
      expect(order).toEqual(['commit', 'dispatch']);
    },
  );

  it.each(['RECEBIDO'])('não envia e-mail para %s', async (status) => {
    const { service, tx, emails } = setup('EM_PRODUCAO');
    await service.updateStatus('o1', { status } as never);
    expect(tx.notification.create).not.toHaveBeenCalled();
    expect(emails.dispatch).not.toHaveBeenCalled();
  });

  it('não envia e-mail quando o status não muda', async () => {
    const { service, tx, emails } = setup('PRONTO');
    await service.updateStatus('o1', { status: 'PRONTO' } as never);
    expect(tx.notification.create).not.toHaveBeenCalled();
    expect(emails.dispatch).not.toHaveBeenCalled();
  });
});
