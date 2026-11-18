import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { ProductImagesService } from './product-images.service.js';

function setup() {
  const productImage = modelMock();
  const prisma = { productImage, $transaction: vi.fn() };
  const service = new ProductImagesService(prisma as unknown as PrismaService);
  return { service, prisma, productImage };
}

describe('ProductImagesService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('filtra por productId, ordena por order asc e pagina', async () => {
      const { service, prisma, productImage } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'i1' }], 1]);
      const res = await service.findAll({
        page: 2,
        limit: 5,
        productId: 'p1',
      });
      expect(productImage.findMany).toHaveBeenCalledWith({
        where: { productId: 'p1' },
        orderBy: { order: 'asc' },
        skip: 5,
        take: 5,
      });
      expect(productImage.count).toHaveBeenCalledWith({
        where: { productId: 'p1' },
      });
      expect(res.data).toEqual([{ id: 'i1' }]);
      expect(res.meta).toMatchObject({ total: 1, page: 2, limit: 5 });
    });

    it('sem productId não aplica filtro', async () => {
      const { service, prisma, productImage } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      const res = await service.findAll({ page: 1, limit: 20 });
      expect(productImage.findMany).toHaveBeenCalledWith({
        where: undefined,
        orderBy: { order: 'asc' },
        skip: 0,
        take: 20,
      });
      expect(productImage.count).toHaveBeenCalledWith({ where: undefined });
      expect(res.data).toEqual([]);
      expect(res.meta.total).toBe(0);
      expect(res.meta.totalPages).toBe(1);
    });

    it('calcula meta de paginação', async () => {
      ctx.prisma.$transaction.mockResolvedValue([[{ id: 'i1' }], 25]);
      const res = await ctx.service.findAll({ page: 2, limit: 10 });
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
    it('retorna a imagem encontrada', async () => {
      ctx.productImage.findUnique.mockResolvedValue({ id: 'i1' });
      await expect(ctx.service.findOne('i1')).resolves.toEqual({ id: 'i1' });
      expect(ctx.productImage.findUnique).toHaveBeenCalledWith({
        where: { id: 'i1' },
      });
    });

    it('404 quando não encontra', async () => {
      ctx.productImage.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('cria passando os dados ao Prisma', async () => {
      ctx.productImage.create.mockResolvedValue({ id: 'i1' });
      const dto = {
        productId: 'p1',
        url: 'https://x.com/a.png',
        alt: 'foto',
        order: 2,
      };
      await expect(ctx.service.create(dto)).resolves.toEqual({ id: 'i1' });
      expect(ctx.productImage.create).toHaveBeenCalledWith({ data: dto });
    });

    it('P2003 (produto inexistente) vira 400', async () => {
      ctx.productImage.create.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.create({ productId: 'x', url: 'u' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('P2002 vira 409', async () => {
      ctx.productImage.create.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.create({ productId: 'p1', url: 'u' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('repassa erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.productImage.create.mockRejectedValue(boom);
      await expect(
        ctx.service.create({ productId: 'p1', url: 'u' }),
      ).rejects.toBe(boom);
    });

    it('repassa erro do Prisma com código não mapeado', async () => {
      const err = prismaError('P9999');
      ctx.productImage.create.mockRejectedValue(err);
      await expect(
        ctx.service.create({ productId: 'p1', url: 'u' }),
      ).rejects.toBe(err);
    });
  });

  describe('update', () => {
    it('atualiza com where por id e dados parciais', async () => {
      ctx.productImage.update.mockResolvedValue({ id: 'i1', order: 3 });
      await ctx.service.update('i1', { order: 3 });
      expect(ctx.productImage.update).toHaveBeenCalledWith({
        where: { id: 'i1' },
        data: { order: 3 },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.productImage.update.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.update('x', {})).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('P2003 vira 400', async () => {
      ctx.productImage.update.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.update('i1', { productId: 'x' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('P2002 vira 409', async () => {
      ctx.productImage.update.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.update('i1', {})).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('remove', () => {
    it('remove por id e retorna o registro', async () => {
      ctx.productImage.delete.mockResolvedValue({ id: 'i1' });
      await expect(ctx.service.remove('i1')).resolves.toEqual({ id: 'i1' });
      expect(ctx.productImage.delete).toHaveBeenCalledWith({
        where: { id: 'i1' },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.productImage.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('repassa erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.productImage.delete.mockRejectedValue(boom);
      await expect(ctx.service.remove('i1')).rejects.toBe(boom);
    });
  });
});
