import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { OrderItemsService } from './order-items.service.js';

function setup() {
  const orderItem = modelMock();
  const prisma = { orderItem, $transaction: vi.fn() };
  const service = new OrderItemsService(prisma as unknown as PrismaService);
  return { service, prisma, orderItem };
}

describe('OrderItemsService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('sem filtros usa where vazio e pagina com skip/take', async () => {
      const { service, prisma, orderItem } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'i1' }], 1]);
      const res = await service.findAll({ page: 1, limit: 20 } as never);
      expect(orderItem.findMany).toHaveBeenCalledWith({
        where: {},
        skip: 0,
        take: 20,
      });
      expect(orderItem.count).toHaveBeenCalledWith({ where: {} });
      expect(res.data).toEqual([{ id: 'i1' }]);
      expect(res.meta).toMatchObject({ total: 1, page: 1, limit: 20 });
    });

    it('filtra por orderId e variantId', async () => {
      const { service, prisma, orderItem } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({
        page: 1,
        limit: 10,
        orderId: 'o1',
        variantId: 'v1',
      } as never);
      expect(orderItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { orderId: 'o1', variantId: 'v1' } }),
      );
      expect(orderItem.count).toHaveBeenCalledWith({
        where: { orderId: 'o1', variantId: 'v1' },
      });
    });

    it('filtra apenas por orderId', async () => {
      const { service, prisma, orderItem } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 10, orderId: 'o1' } as never);
      expect(orderItem.findMany.mock.calls[0][0].where).toEqual({
        orderId: 'o1',
      });
    });

    it('calcula skip a partir da página e devolve meta', async () => {
      const { service, prisma, orderItem } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'i1' }], 25]);
      const res = await service.findAll({ page: 2, limit: 10 } as never);
      expect(orderItem.findMany).toHaveBeenCalledWith(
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
    it('retorna o item incluindo a customização', async () => {
      ctx.orderItem.findUnique.mockResolvedValue({ id: 'i1' });
      const res = await ctx.service.findOne('i1');
      expect(res).toEqual({ id: 'i1' });
      expect(ctx.orderItem.findUnique).toHaveBeenCalledWith({
        where: { id: 'i1' },
        include: { customization: true },
      });
    });

    it('404 quando não existe', async () => {
      ctx.orderItem.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    const base = {
      orderId: 'o1',
      productName: 'Caneca',
      quantity: 2,
    };

    it('usa o totalPrice informado quando presente', async () => {
      ctx.orderItem.create.mockResolvedValue({ id: 'i1' });
      await ctx.service.create({
        ...base,
        unitPrice: 10,
        totalPrice: '25.00',
      } as never);
      const { data } = ctx.orderItem.create.mock.calls[0][0];
      expect(data.totalPrice).toBeInstanceOf(Prisma.Decimal);
      expect(data.totalPrice.toFixed(2)).toBe('25.00');
    });

    it('respeita totalPrice 0 informado (não recalcula)', async () => {
      ctx.orderItem.create.mockResolvedValue({ id: 'i1' });
      await ctx.service.create({
        ...base,
        unitPrice: 10,
        totalPrice: 0,
      } as never);
      const { data } = ctx.orderItem.create.mock.calls[0][0];
      expect(data.totalPrice.toFixed(2)).toBe('0.00');
    });

    it('calcula totalPrice = unitPrice * quantity quando omitido', async () => {
      ctx.orderItem.create.mockResolvedValue({ id: 'i1' });
      await ctx.service.create({
        ...base,
        unitPrice: '12.50',
        quantity: 4,
      } as never);
      const { data } = ctx.orderItem.create.mock.calls[0][0];
      expect(data.unitPrice).toBeInstanceOf(Prisma.Decimal);
      expect(data.unitPrice.toFixed(2)).toBe('12.50');
      expect(data.totalPrice.toFixed(2)).toBe('50.00');
    });

    it('mantém precisão decimal: 0.1 * 3 => 0.30', async () => {
      ctx.orderItem.create.mockResolvedValue({ id: 'i1' });
      await ctx.service.create({
        ...base,
        unitPrice: 0.1,
        quantity: 3,
      } as never);
      const { data } = ctx.orderItem.create.mock.calls[0][0];
      expect(data.totalPrice.toFixed(2)).toBe('0.30');
      expect(data.totalPrice.toString()).toBe('0.3');
    });

    it('mantém precisão decimal: 19.90 * 3 => 59.70', async () => {
      ctx.orderItem.create.mockResolvedValue({ id: 'i1' });
      await ctx.service.create({
        ...base,
        unitPrice: 19.9,
        quantity: 3,
      } as never);
      const { data } = ctx.orderItem.create.mock.calls[0][0];
      expect(data.totalPrice.toFixed(2)).toBe('59.70');
    });

    it('repassa os demais campos (variantId, variantName) ao Prisma', async () => {
      ctx.orderItem.create.mockResolvedValue({ id: 'i1' });
      await ctx.service.create({
        ...base,
        variantId: 'v1',
        variantName: 'Branca',
        unitPrice: 10,
      } as never);
      expect(ctx.orderItem.create.mock.calls[0][0].data).toMatchObject({
        orderId: 'o1',
        variantId: 'v1',
        variantName: 'Branca',
        productName: 'Caneca',
        quantity: 2,
      });
    });

    it('aceita variantId null', async () => {
      ctx.orderItem.create.mockResolvedValue({ id: 'i1' });
      await ctx.service.create({
        ...base,
        variantId: null,
        unitPrice: 10,
      } as never);
      expect(ctx.orderItem.create.mock.calls[0][0].data.variantId).toBeNull();
    });

    it('retorna o item criado', async () => {
      ctx.orderItem.create.mockResolvedValue({ id: 'novo' });
      const res = await ctx.service.create({ ...base, unitPrice: 1 } as never);
      expect(res).toEqual({ id: 'novo' });
    });

    it('P2003 (pedido/variante inexistente) vira 400', async () => {
      ctx.orderItem.create.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.create({ ...base, unitPrice: 1 } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('P2002 vira 409', async () => {
      ctx.orderItem.create.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.create({ ...base, unitPrice: 1 } as never),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('propaga erros desconhecidos', async () => {
      const erro = new Error('boom');
      ctx.orderItem.create.mockRejectedValue(erro);
      await expect(
        ctx.service.create({ ...base, unitPrice: 1 } as never),
      ).rejects.toBe(erro);
    });
  });

  describe('update', () => {
    it('com totalPrice informado converte para Decimal sem ler o item atual', async () => {
      ctx.orderItem.update.mockResolvedValue({ id: 'i1' });
      await ctx.service.update('i1', {
        unitPrice: 5,
        totalPrice: '30.00',
      } as never);
      expect(ctx.orderItem.findUnique).not.toHaveBeenCalled();
      const { where, data } = ctx.orderItem.update.mock.calls[0][0];
      expect(where).toEqual({ id: 'i1' });
      expect(data.unitPrice.toFixed(2)).toBe('5.00');
      expect(data.totalPrice.toFixed(2)).toBe('30.00');
    });

    it('sem alterar preço/quantidade não lê o item nem mexe no total', async () => {
      ctx.orderItem.update.mockResolvedValue({ id: 'i1' });
      await ctx.service.update('i1', { productName: 'Novo' } as never);
      expect(ctx.orderItem.findUnique).not.toHaveBeenCalled();
      expect(ctx.orderItem.update).toHaveBeenCalledWith({
        where: { id: 'i1' },
        data: { productName: 'Novo' },
      });
    });

    it('alterar apenas quantity recalcula usando o unitPrice atual', async () => {
      ctx.orderItem.findUnique.mockResolvedValue({
        id: 'i1',
        unitPrice: new Prisma.Decimal('19.90'),
        quantity: 1,
      });
      ctx.orderItem.update.mockResolvedValue({ id: 'i1' });
      await ctx.service.update('i1', { quantity: 3 } as never);
      expect(ctx.orderItem.findUnique).toHaveBeenCalledWith({
        where: { id: 'i1' },
      });
      const { data } = ctx.orderItem.update.mock.calls[0][0];
      expect(data.totalPrice.toFixed(2)).toBe('59.70');
      expect(data.quantity).toBe(3);
    });

    it('alterar apenas unitPrice recalcula usando a quantity atual', async () => {
      ctx.orderItem.findUnique.mockResolvedValue({
        id: 'i1',
        unitPrice: new Prisma.Decimal('10.00'),
        quantity: 3,
      });
      ctx.orderItem.update.mockResolvedValue({ id: 'i1' });
      await ctx.service.update('i1', { unitPrice: '0.10' } as never);
      const { data } = ctx.orderItem.update.mock.calls[0][0];
      expect(data.unitPrice).toBeInstanceOf(Prisma.Decimal);
      expect(data.totalPrice.toFixed(2)).toBe('0.30');
    });

    it('alterar unitPrice e quantity juntos ignora os valores atuais', async () => {
      ctx.orderItem.findUnique.mockResolvedValue({
        id: 'i1',
        unitPrice: new Prisma.Decimal('99.99'),
        quantity: 99,
      });
      ctx.orderItem.update.mockResolvedValue({ id: 'i1' });
      await ctx.service.update('i1', { unitPrice: 2.5, quantity: 4 } as never);
      const { data } = ctx.orderItem.update.mock.calls[0][0];
      expect(data.totalPrice.toFixed(2)).toBe('10.00');
    });

    it('404 ao recalcular quando o item não existe', async () => {
      ctx.orderItem.findUnique.mockResolvedValue(null);
      await expect(
        ctx.service.update('x', { quantity: 2 } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(ctx.orderItem.update).not.toHaveBeenCalled();
    });

    it('P2025 vira 404', async () => {
      ctx.orderItem.update.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.update('x', { productName: 'a' } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('P2003 vira 400', async () => {
      ctx.orderItem.update.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.update('i1', { variantId: 'inexistente' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('P2002 vira 409', async () => {
      ctx.orderItem.update.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.update('i1', { productName: 'a' } as never),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('remove', () => {
    it('remove e retorna o item', async () => {
      ctx.orderItem.delete.mockResolvedValue({ id: 'i1' });
      const res = await ctx.service.remove('i1');
      expect(res).toEqual({ id: 'i1' });
      expect(ctx.orderItem.delete).toHaveBeenCalledWith({
        where: { id: 'i1' },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.orderItem.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('propaga erros desconhecidos', async () => {
      const erro = new Error('boom');
      ctx.orderItem.delete.mockRejectedValue(erro);
      await expect(ctx.service.remove('i1')).rejects.toBe(erro);
    });
  });
});
