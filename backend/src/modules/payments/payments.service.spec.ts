import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import type { EmailDispatcherService } from '../emails/email-dispatcher.service.js';
import type { PainelEventosService } from '../painel-eventos/painel-eventos.service.js';
import { PaymentsService } from './payments.service.js';

function setup() {
  const payment = modelMock();
  const order = modelMock();
  const notification = modelMock();
  const productVariant = modelMock();
  const prisma = {
    payment,
    order,
    notification,
    productVariant,
    $transaction: vi.fn(),
  };
  const emails = { dispatch: vi.fn().mockResolvedValue(undefined) };
  const painel = { emitir: vi.fn() };
  const service = new PaymentsService(
    prisma as unknown as PrismaService,
    emails as unknown as EmailDispatcherService,
    painel as unknown as PainelEventosService,
  );
  return {
    service,
    prisma,
    payment,
    order,
    notification,
    productVariant,
    emails,
    painel,
  };
}

describe('PaymentsService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('lista sem filtros, ordena por createdAt desc e pagina', async () => {
      const { service, prisma, payment } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'p1' }], 1]);
      const res = await service.findAll({ page: 1, limit: 10 } as never);
      expect(payment.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      });
      expect(payment.count).toHaveBeenCalledWith({ where: {} });
      expect(res.data).toEqual([{ id: 'p1' }]);
      expect(res.meta).toMatchObject({ total: 1, page: 1, limit: 10 });
    });

    it('aplica filtros orderId, status e method', async () => {
      const { service, prisma, payment } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({
        page: 1,
        limit: 10,
        orderId: 'o1',
        status: 'PAGO',
        method: 'PIX',
      } as never);
      const where = { orderId: 'o1', status: 'PAGO', method: 'PIX' };
      expect(payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );
      expect(payment.count).toHaveBeenCalledWith({ where });
    });

    it('filtra apenas por um campo por vez', async () => {
      const { service, prisma, payment } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({
        page: 1,
        limit: 10,
        method: 'Á_VISTA',
      } as never);
      expect(payment.count).toHaveBeenCalledWith({
        where: { method: 'Á_VISTA' },
      });
    });

    it('calcula skip/take e meta para páginas seguintes', async () => {
      const { service, prisma, payment } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'p3' }], 25]);
      const res = await service.findAll({ page: 2, limit: 10 } as never);
      expect(payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 10 }),
      );
      expect(res.meta).toEqual({
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });
  });

  describe('findOne', () => {
    it('retorna o pagamento encontrado', async () => {
      ctx.payment.findUnique.mockResolvedValue({ id: 'p1' });
      await expect(ctx.service.findOne('p1')).resolves.toEqual({ id: 'p1' });
      expect(ctx.payment.findUnique).toHaveBeenCalledWith({
        where: { id: 'p1' },
      });
    });

    it('404 quando não existe', async () => {
      ctx.payment.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('cria repassando somente os campos do dto ao Prisma', async () => {
      const expires = new Date('2030-01-01T00:00:00Z');
      ctx.payment.create.mockResolvedValue({ id: 'p1' });
      const res = await ctx.service.create({
        orderId: 'o1',
        gateway: 'mercadopago',
        externalId: 'ext-1',
        method: 'PIX',
        status: 'PENDENTE',
        amount: '49.90',
        pixCode: 'codigo',
        pixExpiresAt: expires,
      } as never);
      expect(res).toEqual({ id: 'p1' });
      expect(ctx.payment.create).toHaveBeenCalledWith({
        data: {
          orderId: 'o1',
          gateway: 'mercadopago',
          externalId: 'ext-1',
          method: 'PIX',
          status: 'PENDENTE',
          amount: '49.90',
          pixCode: 'codigo',
          pixExpiresAt: expires,
        },
      });
    });

    it('409 quando externalId já existe (P2002)', async () => {
      ctx.payment.create.mockRejectedValue(prismaError('P2002'));
      const p = ctx.service.create({ orderId: 'o1' } as never);
      await expect(p).rejects.toBeInstanceOf(ConflictException);
      await expect(p).rejects.toThrow(
        'Pagamento já registrado para este id do gateway',
      );
    });

    it('400 quando o pedido não existe (P2003)', async () => {
      ctx.payment.create.mockRejectedValue(prismaError('P2003'));
      const p = ctx.service.create({ orderId: 'nao-existe' } as never);
      await expect(p).rejects.toBeInstanceOf(BadRequestException);
      await expect(p).rejects.toThrow('Pedido informado não existe');
    });

    it('P2025 vira 404', async () => {
      ctx.payment.create.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.create({} as never)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('repassa erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.payment.create.mockRejectedValue(boom);
      await expect(ctx.service.create({} as never)).rejects.toBe(boom);
    });

    it('repassa erros Prisma com código não mapeado', async () => {
      const err = prismaError('P2000');
      ctx.payment.create.mockRejectedValue(err);
      await expect(ctx.service.create({} as never)).rejects.toBe(err);
    });
  });

  describe('update', () => {
    it('atualiza campos simples sem tocar em webhookPayload', async () => {
      ctx.payment.update.mockResolvedValue({ id: 'p1' });
      await ctx.service.update('p1', { status: 'FALHOU' } as never);
      expect(ctx.payment.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { status: 'FALHOU' },
      });
      const { data } = ctx.payment.update.mock.calls[0][0];
      expect('webhookPayload' in data).toBe(false);
    });

    it('repassa webhookPayload como JSON', async () => {
      ctx.payment.update.mockResolvedValue({ id: 'p1' });
      const payload = { evento: 'pago', valor: 10 };
      await ctx.service.update('p1', { webhookPayload: payload } as never);
      expect(ctx.payment.update.mock.calls[0][0].data).toEqual({
        webhookPayload: payload,
      });
    });

    it('webhookPayload null limpa o campo com Prisma.JsonNull', async () => {
      ctx.payment.update.mockResolvedValue({ id: 'p1' });
      await ctx.service.update('p1', { webhookPayload: null } as never);
      expect(ctx.payment.update.mock.calls[0][0].data.webhookPayload).toBe(
        Prisma.JsonNull,
      );
    });

    it('repassa paidAt e demais campos', async () => {
      const paidAt = new Date('2030-05-05T10:00:00Z');
      ctx.payment.update.mockResolvedValue({ id: 'p1' });
      await ctx.service.update('p1', {
        paidAt,
        amount: '10',
        pixCode: null,
      } as never);
      expect(ctx.payment.update.mock.calls[0][0].data).toEqual({
        paidAt,
        amount: '10',
        pixCode: null,
      });
    });

    it('404 quando não existe (P2025)', async () => {
      ctx.payment.update.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.update('x', {} as never)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('409 quando externalId já existe (P2002)', async () => {
      ctx.payment.update.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.update('p1', { externalId: 'dup' } as never),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('400 quando o pedido não existe (P2003)', async () => {
      ctx.payment.update.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.update('p1', { orderId: 'nope' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('repassa erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.payment.update.mockRejectedValue(boom);
      await expect(ctx.service.update('p1', {} as never)).rejects.toBe(boom);
    });
  });

  describe('remove', () => {
    it('remove e retorna o pagamento', async () => {
      ctx.payment.delete.mockResolvedValue({ id: 'p1' });
      await expect(ctx.service.remove('p1')).resolves.toEqual({ id: 'p1' });
      expect(ctx.payment.delete).toHaveBeenCalledWith({ where: { id: 'p1' } });
    });

    it('404 quando não existe (P2025)', async () => {
      ctx.payment.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('repassa erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.payment.delete.mockRejectedValue(boom);
      await expect(ctx.service.remove('p1')).rejects.toBe(boom);
    });
  });

  describe('markAsPaid', () => {
    const now = new Date('2031-03-03T12:00:00.000Z');
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(now);
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('404 se o pagamento não existe e não abre transação', async () => {
      ctx.payment.findUnique.mockResolvedValue(null);
      await expect(ctx.service.markAsPaid('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(ctx.prisma.$transaction).not.toHaveBeenCalled();
      expect(ctx.payment.update).not.toHaveBeenCalled();
      expect(ctx.order.update).not.toHaveBeenCalled();
    });

    it('marca pagamento como PAGO com paidAt e pedido com paymentStatus PAGO', async () => {
      ctx.payment.findUnique.mockResolvedValue({ id: 'p1', orderId: 'o1' });
      const updatedPayment = { id: 'p1', status: 'PAGO', paidAt: now };
      ctx.payment.update.mockReturnValue('PAYMENT_OP');
      ctx.order.update.mockReturnValue('ORDER_OP');
      ctx.prisma.$transaction.mockResolvedValue([updatedPayment, { id: 'o1' }]);

      const res = await ctx.service.markAsPaid('p1');

      expect(res).toBe(updatedPayment);
      expect(ctx.payment.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { status: 'PAGO', paidAt: now },
      });
      expect(ctx.order.update).toHaveBeenCalledWith({
        where: { id: 'o1' },
        data: { paymentStatus: 'PAGO' },
      });
      expect(ctx.prisma.$transaction).toHaveBeenCalledWith([
        'PAYMENT_OP',
        'ORDER_OP',
      ]);
    });

    it('não altera Order.status (data só contém paymentStatus)', async () => {
      ctx.payment.findUnique.mockResolvedValue({ id: 'p1', orderId: 'o1' });
      ctx.prisma.$transaction.mockResolvedValue([{ id: 'p1' }, {}]);
      await ctx.service.markAsPaid('p1');
      const { data } = ctx.order.update.mock.calls[0][0];
      expect(Object.keys(data)).toEqual(['paymentStatus']);
      expect(data).not.toHaveProperty('status');
    });

    it('na primeira confirmação baixa o estoque das variantes, somando itens iguais', async () => {
      ctx.payment.findUnique.mockResolvedValue({ id: 'p1', orderId: 'o1' });
      ctx.order.findUnique.mockResolvedValue({
        paymentStatus: 'PENDENTE',
        customer: { email: 'a@b.com' },
        items: [
          { variantId: 'v1', quantity: 2 },
          { variantId: 'v1', quantity: 1 },
          { variantId: 'v2', quantity: 4 },
          { variantId: null, quantity: 9 },
        ],
      });
      ctx.payment.update.mockReturnValue('PAYMENT_OP');
      ctx.order.update.mockReturnValue('ORDER_OP');
      ctx.notification.upsert.mockReturnValue('NOTIF_OP');
      ctx.productVariant.update.mockImplementation(
        (args: { where: { id: string } }) => `ESTOQUE_${args.where.id}`,
      );
      ctx.prisma.$transaction.mockResolvedValue([
        { id: 'p1' },
        {},
        { id: 'n1' },
      ]);

      await ctx.service.markAsPaid('p1');

      expect(ctx.productVariant.update).toHaveBeenCalledTimes(2);
      expect(ctx.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'v1' },
        data: { stock: { decrement: 3 } },
      });
      expect(ctx.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'v2' },
        data: { stock: { decrement: 4 } },
      });
      expect(ctx.prisma.$transaction).toHaveBeenCalledWith([
        'PAYMENT_OP',
        'ORDER_OP',
        'NOTIF_OP',
        'ESTOQUE_v1',
        'ESTOQUE_v2',
      ]);
    });

    it('não baixa o estoque de produto sob demanda, mas baixa os demais', async () => {
      ctx.payment.findUnique.mockResolvedValue({ id: 'p1', orderId: 'o1' });
      ctx.order.findUnique.mockResolvedValue({
        paymentStatus: 'PENDENTE',
        customer: { email: 'a@b.com' },
        items: [
          { variantId: 'v1', quantity: 5, variant: { product: { onDemand: true } } },
          { variantId: 'v2', quantity: 4, variant: { product: { onDemand: false } } },
        ],
      });
      ctx.payment.update.mockReturnValue('PAYMENT_OP');
      ctx.order.update.mockReturnValue('ORDER_OP');
      ctx.notification.upsert.mockReturnValue('NOTIF_OP');
      ctx.productVariant.update.mockImplementation(
        (args: { where: { id: string } }) => `ESTOQUE_${args.where.id}`,
      );
      ctx.prisma.$transaction.mockResolvedValue([{ id: 'p1' }, {}, { id: 'n1' }]);

      await ctx.service.markAsPaid('p1');

      expect(ctx.productVariant.update).toHaveBeenCalledTimes(1);
      expect(ctx.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'v2' },
        data: { stock: { decrement: 4 } },
      });
    });

    it('confirmação repetida não baixa o estoque de novo', async () => {
      ctx.payment.findUnique.mockResolvedValue({ id: 'p1', orderId: 'o1' });
      ctx.order.findUnique.mockResolvedValue({
        paymentStatus: 'PAGO',
        customer: { email: 'a@b.com' },
        items: [{ variantId: 'v1', quantity: 2 }],
      });
      ctx.prisma.$transaction.mockResolvedValue([{ id: 'p1' }, {}]);

      await ctx.service.markAsPaid('p1');

      expect(ctx.productVariant.update).not.toHaveBeenCalled();
    });

    it('P2025 na transação vira 404', async () => {
      ctx.payment.findUnique.mockResolvedValue({ id: 'p1', orderId: 'o1' });
      ctx.prisma.$transaction.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.markAsPaid('p1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('repassa erros desconhecidos da transação', async () => {
      ctx.payment.findUnique.mockResolvedValue({ id: 'p1', orderId: 'o1' });
      const boom = new Error('boom');
      ctx.prisma.$transaction.mockRejectedValue(boom);
      await expect(ctx.service.markAsPaid('p1')).rejects.toBe(boom);
    });
  });
});
