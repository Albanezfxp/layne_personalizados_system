import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { OrderStatusHistoryService } from './order-status-history.service.js';

function setup() {
  const orderStatusHistory = modelMock();
  const prisma = { orderStatusHistory, $transaction: vi.fn() };
  const service = new OrderStatusHistoryService(
    prisma as unknown as PrismaService,
  );
  return { service, prisma, orderStatusHistory };
}

describe('OrderStatusHistoryService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('lista ordenado por createdAt desc, com paginação e filtro por orderId', async () => {
      const { service, prisma, orderStatusHistory } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'h1' }], 25]);
      const res = await service.findAll({
        page: 2,
        limit: 10,
        orderId: 'o1',
      });
      expect(orderStatusHistory.findMany).toHaveBeenCalledWith({
        where: { orderId: 'o1' },
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      });
      expect(orderStatusHistory.count).toHaveBeenCalledWith({
        where: { orderId: 'o1' },
      });
      expect(res.data).toEqual([{ id: 'h1' }]);
      expect(res.meta).toEqual({
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it('sem orderId, não aplica filtro', async () => {
      const { service, prisma, orderStatusHistory } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      const res = await service.findAll({ page: 1, limit: 20 });
      expect(orderStatusHistory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: undefined, skip: 0, take: 20 }),
      );
      expect(orderStatusHistory.count).toHaveBeenCalledWith({
        where: undefined,
      });
      expect(res.data).toEqual([]);
      expect(res.meta.total).toBe(0);
      expect(res.meta.totalPages).toBe(1);
    });
  });

  describe('findOne', () => {
    it('retorna o registro encontrado', async () => {
      ctx.orderStatusHistory.findUnique.mockResolvedValue({ id: 'h1' });
      await expect(ctx.service.findOne('h1')).resolves.toEqual({ id: 'h1' });
      expect(ctx.orderStatusHistory.findUnique).toHaveBeenCalledWith({
        where: { id: 'h1' },
      });
    });

    it('404 quando não encontra', async () => {
      ctx.orderStatusHistory.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('cria repassando o dto ao Prisma', async () => {
      const dto = {
        orderId: 'o1',
        fromStatus: 'RECEBIDO',
        toStatus: 'EM_PRODUCAO',
        changedBy: 'admin',
      } as const;
      ctx.orderStatusHistory.create.mockResolvedValue({ id: 'h1', ...dto });
      const res = await ctx.service.create({ ...dto });
      expect(ctx.orderStatusHistory.create).toHaveBeenCalledWith({
        data: dto,
      });
      expect(res).toMatchObject({ id: 'h1' });
    });

    it('400 quando o pedido não existe (P2003)', async () => {
      ctx.orderStatusHistory.create.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.create({ orderId: 'x', toStatus: 'PRONTO' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('repassa erros desconhecidos', async () => {
      const erro = new Error('falha');
      ctx.orderStatusHistory.create.mockRejectedValue(erro);
      await expect(
        ctx.service.create({ orderId: 'o1', toStatus: 'PRONTO' }),
      ).rejects.toBe(erro);
    });

    it('repassa outros códigos do Prisma sem converter', async () => {
      const erro = prismaError('P2002');
      ctx.orderStatusHistory.create.mockRejectedValue(erro);
      await expect(
        ctx.service.create({ orderId: 'o1', toStatus: 'PRONTO' }),
      ).rejects.toBe(erro);
    });
  });

  describe('log imutável', () => {
    it('não expõe update nem remove', () => {
      const service = ctx.service as unknown as Record<string, unknown>;
      expect(service.update).toBeUndefined();
      expect(service.remove).toBeUndefined();
    });
  });
});
