import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import type { EmailDispatcherService } from '../emails/email-dispatcher.service.js';
import { OrdersService } from './orders.service.js';

function setup() {
  const order = modelMock();
  const prisma = { order, $transaction: vi.fn() };
  const emails = { dispatch: vi.fn().mockResolvedValue(undefined) };
  const service = new OrdersService(
    prisma as unknown as PrismaService,
    emails as unknown as EmailDispatcherService,
  );
  return { service, prisma, order, emails };
}

describe('OrdersService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('pagina, filtra e devolve { data, meta }', async () => {
      const { service, prisma, order } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: '1' }], 45]);

      const res = await service.findAll({
        page: 2,
        limit: 20,
        status: 'RECEBIDO',
        paymentStatus: 'PAGO',
      } as never);

      expect(order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'RECEBIDO', paymentStatus: 'PAGO' },
          skip: 20,
          take: 20,
          orderBy: { createdAt: 'desc' },
        }),
      );
      expect(order.count).toHaveBeenCalledWith({
        where: { status: 'RECEBIDO', paymentStatus: 'PAGO' },
      });
      expect(res.data).toEqual([{ id: '1' }]);
      expect(res.meta).toMatchObject({
        total: 45,
        page: 2,
        limit: 20,
        totalPages: 3,
      });
    });
  });

  describe('findOne / findByTrackingToken', () => {
    it('lança 404 quando o pedido não existe', async () => {
      ctx.order.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(ctx.service.findByTrackingToken('t')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('rastreio público não seleciona dados pessoais do cliente', async () => {
      ctx.order.findUnique.mockResolvedValue({ number: 1 });
      await ctx.service.findByTrackingToken('tok');
      const arg = ctx.order.findUnique.mock.calls[0][0];
      expect(arg.where).toEqual({ trackingToken: 'tok' });
      expect(arg.select).not.toHaveProperty('customer');
      expect(arg.select).not.toHaveProperty('addressStreet');
      expect(arg.select).not.toHaveProperty('trackingToken');
    });
  });

  describe('create', () => {
    const base = {
      customerId: 'c1',
      deliveryType: 'RETIRADA',
      subtotal: '100.00',
    };

    it('calcula total = subtotal + frete e cria o primeiro histórico', async () => {
      ctx.order.create.mockResolvedValue({ id: 'o1' });
      await ctx.service.create({ ...base, shippingFee: '12.50' } as never);
      const { data } = ctx.order.create.mock.calls[0][0];
      expect(data.total).toBe('112.50');
      expect(data.statusHistory).toEqual({ create: { toStatus: 'RECEBIDO' } });
    });

    it('frete ausente conta como zero', async () => {
      ctx.order.create.mockResolvedValue({});
      await ctx.service.create(base as never);
      expect(ctx.order.create.mock.calls[0][0].data.total).toBe('100.00');
    });

    it('respeita o total informado', async () => {
      ctx.order.create.mockResolvedValue({});
      await ctx.service.create({ ...base, total: '99.00' } as never);
      expect(ctx.order.create.mock.calls[0][0].data.total).toBe('99.00');
    });

    it('P2003 vira 400', async () => {
      ctx.order.create.mockRejectedValue(prismaError('P2003'));
      await expect(ctx.service.create(base as never)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('update', () => {
    const atual = {
      id: 'o1',
      deliveryType: 'RETIRADA',
      subtotal: { toString: () => '100.00' },
      shippingFee: { toString: () => '10.00' },
    };

    it('404 se o pedido não existe', async () => {
      ctx.order.findUnique.mockResolvedValue(null);
      await expect(ctx.service.update('x', {})).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('exige endereço ao mudar para ENTREGA', async () => {
      ctx.order.findUnique.mockResolvedValue(atual);
      await expect(
        ctx.service.update('o1', { deliveryType: 'ENTREGA' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(ctx.order.update).not.toHaveBeenCalled();
    });

    it('recalcula o total quando o frete muda', async () => {
      ctx.order.findUnique.mockResolvedValue(atual);
      ctx.order.update.mockResolvedValue({});
      await ctx.service.update('o1', { shippingFee: '20.00' } as never);
      expect(ctx.order.update.mock.calls[0][0].data.total).toBe('120.00');
    });

    it('não recalcula o total quando ele é informado', async () => {
      ctx.order.findUnique.mockResolvedValue(atual);
      ctx.order.update.mockResolvedValue({});
      await ctx.service.update('o1', {
        shippingFee: '20.00',
        total: '1.00',
      } as never);
      expect(ctx.order.update.mock.calls[0][0].data.total).toBe('1.00');
    });
  });

  describe('updateStatus', () => {
    // Executa o callback da transação com um "tx" falso.
    function runTx(atual: unknown) {
      const tx = {
        order: {
          findUnique: vi.fn().mockResolvedValue(atual),
          update: vi.fn().mockResolvedValue({ id: 'o1' }),
        },
        orderStatusHistory: { create: vi.fn().mockResolvedValue({ id: 'h1' }) },
        notification: { create: vi.fn().mockResolvedValue({ id: 'n1' }) },
      };
      ctx.prisma.$transaction.mockImplementation(
        (cb: (t: typeof tx) => unknown) => cb(tx),
      );
      return tx;
    }

    it.each(['EM_PRODUCAO', 'PRONTO', 'ENTREGUE'])(
      'bloqueia %s se o pagamento não foi confirmado',
      async (status) => {
        const tx = runTx({
          id: 'o1',
          status: 'RECEBIDO',
          paymentStatus: 'PENDENTE',
        });
        await expect(
          ctx.service.updateStatus('o1', { status } as never),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(tx.order.update).not.toHaveBeenCalled();
        expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
      },
    );

    it('permite AGUARDANDO_APROVACAO sem pagamento confirmado', async () => {
      const tx = runTx({
        id: 'o1',
        status: 'RECEBIDO',
        paymentStatus: 'PENDENTE',
      });
      await ctx.service.updateStatus('o1', {
        status: 'AGUARDANDO_APROVACAO',
      } as never);
      expect(tx.order.update).toHaveBeenCalled();
    });

    it('atualiza e grava histórico com o status anterior', async () => {
      const tx = runTx({
        id: 'o1',
        status: 'RECEBIDO',
        paymentStatus: 'PAGO',
        customer: { email: 'ana@exemplo.com' },
      });
      await ctx.service.updateStatus('o1', {
        status: 'EM_PRODUCAO',
        changedBy: 'Layne',
      } as never);
      expect(tx.order.update).toHaveBeenCalledWith({
        where: { id: 'o1' },
        data: { status: 'EM_PRODUCAO' },
      });
      expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
        data: {
          orderId: 'o1',
          fromStatus: 'RECEBIDO',
          toStatus: 'EM_PRODUCAO',
          changedBy: 'Layne',
        },
      });
    });

    it('404 se o pedido não existe', async () => {
      runTx(null);
      await expect(
        ctx.service.updateStatus('x', { status: 'PRONTO' } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('remove', () => {
    it('P2025 vira 404 e P2002 vira 409', async () => {
      ctx.order.delete.mockRejectedValueOnce(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      ctx.order.delete.mockRejectedValueOnce(prismaError('P2002'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });
});
