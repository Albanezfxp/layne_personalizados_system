import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { CategoriesService } from './categories.service.js';

function setup() {
  const category = modelMock();
  const prisma = { category, $transaction: vi.fn() };
  const service = new CategoriesService(prisma as unknown as PrismaService);
  return { service, prisma, category };
}

describe('CategoriesService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('lista sem filtros, ordena por order e name e pagina', async () => {
      const { service, prisma, category } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'c1' }], 1]);
      const res = await service.findAll({ page: 1, limit: 20 });
      expect(category.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
        skip: 0,
        take: 20,
      });
      expect(category.count).toHaveBeenCalledWith({ where: {} });
      expect(res.data).toEqual([{ id: 'c1' }]);
      expect(res.meta).toMatchObject({
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('calcula skip/take e meta para páginas seguintes', async () => {
      const { service, prisma, category } = ctx;
      prisma.$transaction.mockResolvedValue([[], 25]);
      const res = await service.findAll({ page: 2, limit: 10 });
      expect(category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 10 }),
      );
      expect(res.meta).toMatchObject({
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it('filtra por parentId', async () => {
      const { service, prisma, category } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 20, parentId: 'pai-1' });
      expect(category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { parentId: 'pai-1' } }),
      );
      expect(category.count).toHaveBeenCalledWith({
        where: { parentId: 'pai-1' },
      });
    });

    it('root=true filtra categorias raiz (parentId = null)', async () => {
      const { service, prisma, category } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 20, root: true });
      expect(category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { parentId: null } }),
      );
      expect(category.count).toHaveBeenCalledWith({
        where: { parentId: null },
      });
    });

    it('root=false não aplica filtro', async () => {
      const { service, prisma, category } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 20, root: false });
      expect(category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
    });

    it('parentId tem precedência sobre root', async () => {
      const { service, prisma, category } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({
        page: 1,
        limit: 20,
        parentId: 'pai-1',
        root: true,
      });
      expect(category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { parentId: 'pai-1' } }),
      );
    });

    it('retorna totalPages = 1 quando não há registros', async () => {
      ctx.prisma.$transaction.mockResolvedValue([[], 0]);
      const res = await ctx.service.findAll({ page: 1, limit: 20 });
      expect(res.meta.totalPages).toBe(1);
      expect(res.data).toEqual([]);
    });
  });

  describe('findOne', () => {
    it('retorna a categoria incluindo parent e children ordenados', async () => {
      const found = { id: 'c1', parent: null, children: [] };
      ctx.category.findUnique.mockResolvedValue(found);
      await expect(ctx.service.findOne('c1')).resolves.toBe(found);
      expect(ctx.category.findUnique).toHaveBeenCalledWith({
        where: { id: 'c1' },
        include: {
          parent: true,
          children: { orderBy: [{ order: 'asc' }, { name: 'asc' }] },
        },
      });
    });

    it('404 quando não encontra', async () => {
      ctx.category.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('cria repassando os dados ao Prisma', async () => {
      const input = { name: 'Canecas', slug: 'canecas', order: 2 };
      ctx.category.create.mockResolvedValue({ id: 'c1', ...input });
      const res = await ctx.service.create(input);
      expect(ctx.category.create).toHaveBeenCalledWith({ data: input });
      expect(res).toMatchObject({ id: 'c1', slug: 'canecas' });
    });

    it('P2002 (slug duplicado) vira 409', async () => {
      ctx.category.create.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.create({ name: 'A', slug: 'a' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('P2003 (pai inexistente) vira 400', async () => {
      ctx.category.create.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.create({ name: 'A', slug: 'a', parentId: 'nao-existe' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('P2025 vira 404', async () => {
      ctx.category.create.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.create({ name: 'A', slug: 'a' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('relança erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.category.create.mockRejectedValue(boom);
      await expect(ctx.service.create({ name: 'A', slug: 'a' })).rejects.toBe(
        boom,
      );
    });

    it('relança erro do Prisma com código não mapeado', async () => {
      const err = prismaError('P9999');
      ctx.category.create.mockRejectedValue(err);
      await expect(ctx.service.create({ name: 'A', slug: 'a' })).rejects.toBe(
        err,
      );
    });
  });

  describe('update', () => {
    it('atualiza repassando where e data', async () => {
      ctx.category.update.mockResolvedValue({ id: 'c1', name: 'Novo' });
      const res = await ctx.service.update('c1', { name: 'Novo' });
      expect(ctx.category.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: { name: 'Novo' },
      });
      expect(res).toMatchObject({ name: 'Novo' });
    });

    it('400 se a categoria for pai de si mesma, sem chamar o Prisma', async () => {
      await expect(
        ctx.service.update('c1', { parentId: 'c1' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(ctx.category.update).not.toHaveBeenCalled();
    });

    it('permite definir outro pai', async () => {
      ctx.category.update.mockResolvedValue({ id: 'c1' });
      await ctx.service.update('c1', { parentId: 'c2' });
      expect(ctx.category.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: { parentId: 'c2' },
      });
    });

    it('permite remover o pai (parentId null)', async () => {
      ctx.category.update.mockResolvedValue({ id: 'c1' });
      await ctx.service.update('c1', { parentId: null });
      expect(ctx.category.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: { parentId: null },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.category.update.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.update('x', { name: 'N' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('P2002 vira 409', async () => {
      ctx.category.update.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.update('c1', { slug: 'repetido' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('P2003 vira 400', async () => {
      ctx.category.update.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.update('c1', { parentId: 'nao-existe' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('relança erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.category.update.mockRejectedValue(boom);
      await expect(ctx.service.update('c1', { name: 'N' })).rejects.toBe(boom);
    });
  });

  describe('remove', () => {
    it('exclui e retorna a categoria removida', async () => {
      ctx.category.delete.mockResolvedValue({ id: 'c1' });
      await expect(ctx.service.remove('c1')).resolves.toEqual({ id: 'c1' });
      expect(ctx.category.delete).toHaveBeenCalledWith({ where: { id: 'c1' } });
    });

    it('P2003 vira 409 com mensagem sobre produtos/subcategorias vinculados', async () => {
      ctx.category.delete.mockRejectedValue(prismaError('P2003'));
      const promise = ctx.service.remove('c1');
      await expect(promise).rejects.toBeInstanceOf(ConflictException);
      await expect(promise).rejects.toThrow(/produtos ou subcategorias/);
    });

    it('P2025 vira 404', async () => {
      ctx.category.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('relança erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.category.delete.mockRejectedValue(boom);
      await expect(ctx.service.remove('c1')).rejects.toBe(boom);
    });
  });
});
