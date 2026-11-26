import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { ProductVariantsService } from './product-variants.service.js';

function setup() {
  const productVariant = modelMock();
  const prisma = { productVariant, $transaction: vi.fn() };
  const service = new ProductVariantsService(
    prisma as unknown as PrismaService,
  );
  return { service, prisma, productVariant };
}

describe('ProductVariantsService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('filtra por productId e pagina', async () => {
      const { service, prisma, productVariant } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'v1' }], 1]);
      const res = await service.findAll({
        page: 1,
        limit: 10,
        productId: 'p1',
      } as never);
      expect(productVariant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { productId: 'p1' },
          skip: 0,
          take: 10,
        }),
      );
      expect(res.meta.total).toBe(1);
    });
  });

  describe('create', () => {
    it('409 se já existe variante com a mesma combinação (inclusive com null)', async () => {
      ctx.productVariant.findFirst.mockResolvedValue({ id: 'outra' });
      await expect(
        ctx.service.create({
          productId: 'p1',
          colorId: null,
          size: null,
        } as never),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(ctx.productVariant.create).not.toHaveBeenCalled();
    });

    it('cria quando não há duplicidade e converte o preço para Decimal', async () => {
      ctx.productVariant.findFirst.mockResolvedValue(null);
      ctx.productVariant.create.mockResolvedValue({ id: 'v1' });
      await ctx.service.create({
        productId: 'p1',
        colorId: 'cor-branco',
        price: '29.90',
      } as never);
      const { data } = ctx.productVariant.create.mock.calls[0][0];
      expect(data.price.toString()).toBe('29.9');
    });

    it('P2003 (produto inexistente) vira 400', async () => {
      ctx.productVariant.findFirst.mockResolvedValue(null);
      ctx.productVariant.create.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.create({ productId: 'nao-existe' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('update', () => {
    it('404 se a variante não existe', async () => {
      ctx.productVariant.findUnique.mockResolvedValue(null);
      await expect(
        ctx.service.update('x', { stock: 1 } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('ignora a própria variante ao checar duplicidade', async () => {
      ctx.productVariant.findUnique.mockResolvedValue({
        id: 'v1',
        productId: 'p1',
        colorId: 'cor-branco',
        size: null,
      });
      ctx.productVariant.findFirst.mockResolvedValue(null);
      ctx.productVariant.update.mockResolvedValue({ id: 'v1' });
      await ctx.service.update('v1', { size: '325ml' } as never);
      expect(ctx.productVariant.findFirst.mock.calls[0][0].where).toMatchObject(
        {
          productId: 'p1',
          colorId: 'cor-branco',
          size: '325ml',
          NOT: { id: 'v1' },
        },
      );
    });
  });

  describe('adjustStock', () => {
    it('incremento positivo usa update atômico', async () => {
      ctx.productVariant.update.mockResolvedValue({ id: 'v1', stock: 15 });
      await ctx.service.adjustStock('v1', { delta: 5 });
      expect(ctx.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'v1' },
        data: { stock: { increment: 5 } },
      });
    });

    it('decremento só aplica se houver estoque suficiente', async () => {
      ctx.productVariant.updateMany.mockResolvedValue({ count: 1 });
      ctx.productVariant.findUnique.mockResolvedValue({ id: 'v1', stock: 2 });
      await ctx.service.adjustStock('v1', { delta: -3 });
      expect(ctx.productVariant.updateMany).toHaveBeenCalledWith({
        where: { id: 'v1', stock: { gte: 3 } },
        data: { stock: { increment: -3 } },
      });
    });

    it('400 quando o estoque é insuficiente', async () => {
      ctx.productVariant.updateMany.mockResolvedValue({ count: 0 });
      ctx.productVariant.findUnique.mockResolvedValue({ id: 'v1', stock: 1 });
      await expect(
        ctx.service.adjustStock('v1', { delta: -3 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('404 quando a variante não existe', async () => {
      ctx.productVariant.updateMany.mockResolvedValue({ count: 0 });
      ctx.productVariant.findUnique.mockResolvedValue(null);
      await expect(
        ctx.service.adjustStock('x', { delta: -1 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
