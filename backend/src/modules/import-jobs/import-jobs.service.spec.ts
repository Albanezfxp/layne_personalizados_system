import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { ImportJobsService } from './import-jobs.service.js';

function setup() {
  const importJob = modelMock();
  const prisma = { importJob, $transaction: vi.fn() };
  const service = new ImportJobsService(prisma as unknown as PrismaService);
  return { service, prisma, importJob };
}

describe('ImportJobsService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('lista sem filtro, ordenando por createdAt desc e paginando', async () => {
      const { service, prisma, importJob } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'j1' }], 1]);
      const res = await service.findAll({ page: 1, limit: 20 });
      expect(importJob.findMany).toHaveBeenCalledWith({
        where: undefined,
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      });
      expect(importJob.count).toHaveBeenCalledWith({ where: undefined });
      expect(res.data).toEqual([{ id: 'j1' }]);
      expect(res.meta.total).toBe(1);
    });

    it('filtra por status no findMany e no count', async () => {
      const { service, prisma, importJob } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 20, status: 'FALHOU' });
      expect(importJob.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'FALHOU' } }),
      );
      expect(importJob.count).toHaveBeenCalledWith({
        where: { status: 'FALHOU' },
      });
    });

    it('calcula skip/take e meta de paginação', async () => {
      const { service, prisma, importJob } = ctx;
      prisma.$transaction.mockResolvedValue([[], 25]);
      const res = await service.findAll({ page: 2, limit: 10 });
      expect(importJob.findMany).toHaveBeenCalledWith(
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
    it('retorna a importação quando existe', async () => {
      ctx.importJob.findUnique.mockResolvedValue({ id: 'j1' });
      await expect(ctx.service.findOne('j1')).resolves.toEqual({ id: 'j1' });
      expect(ctx.importJob.findUnique).toHaveBeenCalledWith({
        where: { id: 'j1' },
      });
    });

    it('404 quando não encontra', async () => {
      ctx.importJob.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('cria repassando os dados ao Prisma', async () => {
      const dto = {
        fileName: 'produtos.csv',
        status: 'CONCLUIDO_COM_ERROS',
        totalRows: 10,
        successRows: 8,
        errorRows: 2,
        errors: [{ row: 3, message: 'SKU inválido' }],
        finishedAt: new Date('2026-01-01T00:00:00Z'),
      } as const;
      ctx.importJob.create.mockResolvedValue({ id: 'j1' });
      const res = await ctx.service.create({
        ...dto,
        errors: [...dto.errors],
      });
      expect(res).toEqual({ id: 'j1' });
      expect(ctx.importJob.create).toHaveBeenCalledWith({
        data: { ...dto, errors: [{ row: 3, message: 'SKU inválido' }] },
      });
    });

    it('cria apenas com fileName (errors fica undefined)', async () => {
      ctx.importJob.create.mockResolvedValue({ id: 'j1' });
      await ctx.service.create({ fileName: 'a.csv' });
      const { data } = ctx.importJob.create.mock.calls[0][0];
      expect(data.fileName).toBe('a.csv');
      expect(data.errors).toBeUndefined();
    });

    it('P2002 vira 409', async () => {
      ctx.importJob.create.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.create({ fileName: 'a.csv' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('P2003 vira 400', async () => {
      ctx.importJob.create.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.create({ fileName: 'a.csv' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('P2025 vira 404', async () => {
      ctx.importJob.create.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.create({ fileName: 'a.csv' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('repassa erros desconhecidos', async () => {
      const erro = new Error('falha de conexão');
      ctx.importJob.create.mockRejectedValue(erro);
      await expect(ctx.service.create({ fileName: 'a.csv' })).rejects.toBe(
        erro,
      );
    });

    it('repassa erro Prisma com código não mapeado', async () => {
      const erro = prismaError('P2000');
      ctx.importJob.create.mockRejectedValue(erro);
      await expect(ctx.service.create({ fileName: 'a.csv' })).rejects.toBe(
        erro,
      );
    });
  });

  describe('update', () => {
    it('atualiza campos simples sem tocar em errors quando ausente', async () => {
      ctx.importJob.update.mockResolvedValue({ id: 'j1' });
      await ctx.service.update('j1', { status: 'CONCLUIDO', totalRows: 5 });
      const arg = ctx.importJob.update.mock.calls[0][0];
      expect(arg.where).toEqual({ id: 'j1' });
      expect(arg.data).toEqual({ status: 'CONCLUIDO', totalRows: 5 });
      expect('errors' in arg.data).toBe(false);
    });

    it('errors: null vira Prisma.JsonNull', async () => {
      ctx.importJob.update.mockResolvedValue({ id: 'j1' });
      await ctx.service.update('j1', { errors: null });
      const { data } = ctx.importJob.update.mock.calls[0][0];
      expect(data.errors).toBe(Prisma.JsonNull);
    });

    it('errors com lista é repassado como está', async () => {
      ctx.importJob.update.mockResolvedValue({ id: 'j1' });
      const errors = [{ row: 0, message: 'x' }];
      await ctx.service.update('j1', { errors });
      const { data } = ctx.importJob.update.mock.calls[0][0];
      expect(data.errors).toEqual(errors);
    });

    it('errors lista vazia é repassada (não vira JsonNull)', async () => {
      ctx.importJob.update.mockResolvedValue({ id: 'j1' });
      await ctx.service.update('j1', { errors: [] });
      const { data } = ctx.importJob.update.mock.calls[0][0];
      expect(data.errors).toEqual([]);
    });

    it('finishedAt: null limpa o valor', async () => {
      ctx.importJob.update.mockResolvedValue({ id: 'j1' });
      await ctx.service.update('j1', { finishedAt: null });
      const { data } = ctx.importJob.update.mock.calls[0][0];
      expect(data.finishedAt).toBeNull();
    });

    it('P2025 vira 404', async () => {
      ctx.importJob.update.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.update('x', { totalRows: 1 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('P2002 vira 409', async () => {
      ctx.importJob.update.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.update('j1', { totalRows: 1 }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('P2003 vira 400', async () => {
      ctx.importJob.update.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.update('j1', { totalRows: 1 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('repassa erros desconhecidos', async () => {
      const erro = new Error('boom');
      ctx.importJob.update.mockRejectedValue(erro);
      await expect(ctx.service.update('j1', {})).rejects.toBe(erro);
    });
  });

  describe('remove', () => {
    it('remove e retorna o registro', async () => {
      ctx.importJob.delete.mockResolvedValue({ id: 'j1' });
      await expect(ctx.service.remove('j1')).resolves.toEqual({ id: 'j1' });
      expect(ctx.importJob.delete).toHaveBeenCalledWith({
        where: { id: 'j1' },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.importJob.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('P2003 vira 400', async () => {
      ctx.importJob.delete.mockRejectedValue(prismaError('P2003'));
      await expect(ctx.service.remove('j1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('P2002 vira 409', async () => {
      ctx.importJob.delete.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.remove('j1')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('repassa erros desconhecidos', async () => {
      const erro = new Error('boom');
      ctx.importJob.delete.mockRejectedValue(erro);
      await expect(ctx.service.remove('j1')).rejects.toBe(erro);
    });
  });
});
