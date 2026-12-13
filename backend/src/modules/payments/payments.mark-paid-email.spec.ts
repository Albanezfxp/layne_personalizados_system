import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock } from '../../common/testing/prisma-mock.js';
import type { EmailDispatcherService } from '../emails/email-dispatcher.service.js';
import type { PainelEventosService } from '../painel-eventos/painel-eventos.service.js';
import { PaymentsService } from './payments.service.js';

function setup(paymentStatus: string) {
  const payment = modelMock();
  const order = modelMock();
  const notification = modelMock();
  const prisma = { payment, order, notification, $transaction: vi.fn() };
  const emails = { dispatch: vi.fn().mockResolvedValue(undefined) };
  const painel = { emitir: vi.fn() };
  const service = new PaymentsService(
    prisma as unknown as PrismaService,
    emails as unknown as EmailDispatcherService,
    painel as unknown as PainelEventosService,
  );
  payment.findUnique.mockResolvedValue({ id: 'p1', orderId: 'o1' });
  order.findUnique.mockResolvedValue({
    id: 'o1',
    paymentStatus,
    customer: { email: 'ana@exemplo.com' },
    items: [],
  });
  return { service, prisma, notification, emails, painel };
}

describe('PaymentsService.markAsPaid — e-mail de confirmação', () => {
  it('cria PEDIDO_CONFIRMADO na transação e envia após o commit', async () => {
    const { service, prisma, notification, emails, painel } = setup('PENDENTE');
    prisma.$transaction.mockResolvedValue([
      { id: 'p1' },
      { id: 'o1' },
      { id: 'n1' },
    ]);

    const res = await service.markAsPaid('p1');

    expect(res).toEqual({ id: 'p1' });
    expect(notification.upsert).toHaveBeenCalledWith({
      where: { dedupeKey: 'confirmado:o1' },
      update: {},
      create: {
        orderId: 'o1',
        type: 'PEDIDO_CONFIRMADO',
        recipient: 'ana@exemplo.com',
        dedupeKey: 'confirmado:o1',
      },
    });
    expect(prisma.$transaction.mock.calls[0][0]).toHaveLength(3);
    expect(emails.dispatch).toHaveBeenCalledWith('n1');
    expect(painel.emitir).toHaveBeenCalledExactlyOnceWith('venda');
  });

  it('não avisa o painel se a transação falhar', async () => {
    const { service, prisma, painel } = setup('PENDENTE');
    prisma.$transaction.mockRejectedValue(new Error('boom'));

    await expect(service.markAsPaid('p1')).rejects.toThrow('boom');

    expect(painel.emitir).not.toHaveBeenCalled();
  });

  it('não cria nem envia e-mail se o pedido já estava pago', async () => {
    const { service, prisma, notification, emails, painel } = setup('PAGO');
    prisma.$transaction.mockResolvedValue([{ id: 'p1' }, { id: 'o1' }]);

    await service.markAsPaid('p1');

    expect(notification.upsert).not.toHaveBeenCalled();
    expect(prisma.$transaction.mock.calls[0][0]).toHaveLength(2);
    expect(emails.dispatch).not.toHaveBeenCalled();
    expect(painel.emitir).not.toHaveBeenCalled();
  });
});

describe('PaymentsService.update — status PAGO', () => {
  it('delega ao markAsPaid em vez de gravar PAGO direto (pedido atualizado e e-mail criado)', async () => {
    const { service, prisma, notification, emails } = setup('PENDENTE');
    const payment = (prisma as unknown as { payment: ReturnType<typeof modelMock> }).payment;
    prisma.$transaction.mockResolvedValue([{ id: 'p1' }, { id: 'o1' }, { id: 'n1' }]);

    await service.update('p1', { status: 'PAGO' } as never);

    expect(notification.upsert).toHaveBeenCalled();
    expect(emails.dispatch).toHaveBeenCalledWith('n1');
    // O único update de pagamento é o de dentro do markAsPaid (com paidAt), nunca { status } puro.
    expect(payment.update).toHaveBeenCalledTimes(1);
    expect(payment.update.mock.calls[0][0].data).toHaveProperty('paidAt');
  });

  it('aplica os outros campos depois, sem repassar o status', async () => {
    const { service, prisma } = setup('PENDENTE');
    const payment = (prisma as unknown as { payment: ReturnType<typeof modelMock> }).payment;
    prisma.$transaction.mockResolvedValue([{ id: 'p1' }, { id: 'o1' }, { id: 'n1' }]);

    await service.update('p1', { status: 'PAGO', pixCode: 'abc' } as never);

    expect(payment.update).toHaveBeenCalledTimes(2);
    expect(payment.update.mock.calls[1][0]).toEqual({
      where: { id: 'p1' },
      data: { pixCode: 'abc' },
    });
  });
});
