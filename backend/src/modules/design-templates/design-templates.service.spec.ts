import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { DesignTemplatesService } from './design-templates.service.js';

function setup() {
  const designTemplate = modelMock();
  const prisma = { designTemplate, $transaction: vi.fn() };
  const service = new DesignTemplatesService(
    prisma as unknown as PrismaService,
  );
  return { service, prisma, designTemplate };
}

const dto = {
  productId: 'p1',
  name: 'Frente',
  baseImageUrl: 'https://x/img.png',
  printX: 0,
  printY: 0,
  printWidth: 100,
  printHeight: 100,
  printWidthMm: 200,
  printHeightMm: 200,
  minDpi: 150,
  idealDpi: 300,
  viewBoxWidth: 160,
  viewBoxHeight: 160,
  technique: 'SUBLIMACAO' as const,
  mirror: true,
  areaMode: 'FRENTE' as const,
  bleedMm: 0,
};

describe('DesignTemplatesService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('lista sem filtro e pagina', async () => {
      const { service, prisma, designTemplate } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 't1' }], 25]);
      const res = await service.findAll({ page: 2, limit: 10 } as never);
      expect(designTemplate.findMany).toHaveBeenCalledWith({
        where: undefined,
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      });
      expect(designTemplate.count).toHaveBeenCalledWith({ where: undefined });
      expect(res.data).toEqual([{ id: 't1' }]);
      expect(res.meta).toMatchObject({
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it('filtra por productId no findMany e no count', async () => {
      const { service, prisma, designTemplate } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 20, productId: 'p1' } as never);
      expect(designTemplate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { productId: 'p1' }, skip: 0 }),
      );
      expect(designTemplate.count).toHaveBeenCalledWith({
        where: { productId: 'p1' },
      });
    });
  });

  describe('findOne', () => {
    it('retorna o template encontrado', async () => {
      ctx.designTemplate.findUnique.mockResolvedValue({ id: 't1' });
      await expect(ctx.service.findOne('t1')).resolves.toEqual({ id: 't1' });
      expect(ctx.designTemplate.findUnique).toHaveBeenCalledWith({
        where: { id: 't1' },
      });
    });

    it('404 quando não existe', async () => {
      ctx.designTemplate.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('cria repassando os dados ao Prisma', async () => {
      ctx.designTemplate.create.mockResolvedValue({ id: 't1' });
      await expect(ctx.service.create(dto)).resolves.toEqual({ id: 't1' });
      expect(ctx.designTemplate.create).toHaveBeenCalledWith({ data: dto });
    });

    it('P2003 (produto inexistente) vira 400', async () => {
      ctx.designTemplate.create.mockRejectedValue(prismaError('P2003'));
      await expect(ctx.service.create(dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('P2002 vira 409', async () => {
      ctx.designTemplate.create.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.create(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('propaga erro desconhecido', async () => {
      const erro = new Error('boom');
      ctx.designTemplate.create.mockRejectedValue(erro);
      await expect(ctx.service.create(dto)).rejects.toBe(erro);
    });

    it('propaga erro Prisma com código não mapeado', async () => {
      const erro = prismaError('P9999');
      ctx.designTemplate.create.mockRejectedValue(erro);
      await expect(ctx.service.create(dto)).rejects.toBe(erro);
    });
  });

  describe('update', () => {
    it('atualiza com where por id e dados parciais', async () => {
      ctx.designTemplate.update.mockResolvedValue({ id: 't1', name: 'Novo' });
      await ctx.service.update('t1', { name: 'Novo' });
      expect(ctx.designTemplate.update).toHaveBeenCalledWith({
        where: { id: 't1' },
        data: { name: 'Novo' },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.designTemplate.update.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.update('x', {})).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('P2003 vira 400', async () => {
      ctx.designTemplate.update.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.update('t1', { productId: 'nao-existe' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('P2002 vira 409', async () => {
      ctx.designTemplate.update.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.update('t1', {})).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('remove', () => {
    it('remove pelo id e retorna o registro', async () => {
      ctx.designTemplate.delete.mockResolvedValue({ id: 't1' });
      await expect(ctx.service.remove('t1')).resolves.toEqual({ id: 't1' });
      expect(ctx.designTemplate.delete).toHaveBeenCalledWith({
        where: { id: 't1' },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.designTemplate.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('P2003 (em uso) vira 400', async () => {
      ctx.designTemplate.delete.mockRejectedValue(prismaError('P2003'));
      await expect(ctx.service.remove('t1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('propaga erro desconhecido', async () => {
      const erro = new Error('boom');
      ctx.designTemplate.delete.mockRejectedValue(erro);
      await expect(ctx.service.remove('t1')).rejects.toBe(erro);
    });
  });
});
