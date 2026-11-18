import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { ArtApprovalsService } from './art-approvals.service.js';

function setup() {
  const artApproval = modelMock();
  const prisma = { artApproval, $transaction: vi.fn() };
  const service = new ArtApprovalsService(prisma as unknown as PrismaService);
  return { service, prisma, artApproval };
}

describe('ArtApprovalsService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('sem filtros usa where vazio, ordena por sentAt desc e pagina', async () => {
      const { service, prisma, artApproval } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'a1' }], 1]);
      const res = await service.findAll({ page: 1, limit: 20 });
      expect(artApproval.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { sentAt: 'desc' },
        skip: 0,
        take: 20,
      });
      expect(artApproval.count).toHaveBeenCalledWith({ where: {} });
      expect(res.data).toEqual([{ id: 'a1' }]);
      expect(res.meta).toMatchObject({ total: 1, page: 1, limit: 20 });
    });

    it('filtra por customizationId e status e calcula skip/take', async () => {
      const { service, prisma, artApproval } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({
        page: 3,
        limit: 10,
        customizationId: 'c1',
        status: 'PENDENTE',
      });
      const where = { customizationId: 'c1', status: 'PENDENTE' };
      expect(artApproval.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where, skip: 20, take: 10 }),
      );
      expect(artApproval.count).toHaveBeenCalledWith({ where });
    });

    it('calcula meta de paginação', async () => {
      ctx.prisma.$transaction.mockResolvedValue([[{ id: 'a1' }], 25]);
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
    it('retorna a aprovação encontrada', async () => {
      ctx.artApproval.findUnique.mockResolvedValue({ id: 'a1' });
      await expect(ctx.service.findOne('a1')).resolves.toEqual({ id: 'a1' });
      expect(ctx.artApproval.findUnique).toHaveBeenCalledWith({
        where: { id: 'a1' },
      });
    });

    it('404 quando não existe', async () => {
      ctx.artApproval.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('cria com customizationId e adminMessage', async () => {
      ctx.artApproval.create.mockResolvedValue({ id: 'a1' });
      const res = await ctx.service.create({
        customizationId: 'c1',
        adminMessage: 'Segue a prova',
      });
      expect(res).toEqual({ id: 'a1' });
      expect(ctx.artApproval.create).toHaveBeenCalledWith({
        data: { customizationId: 'c1', adminMessage: 'Segue a prova' },
      });
    });

    it('adminMessage ausente ou null vira null', async () => {
      ctx.artApproval.create.mockResolvedValue({ id: 'a1' });
      await ctx.service.create({ customizationId: 'c1' });
      await ctx.service.create({ customizationId: 'c1', adminMessage: null });
      expect(ctx.artApproval.create.mock.calls[0][0].data.adminMessage).toBe(
        null,
      );
      expect(ctx.artApproval.create.mock.calls[1][0].data.adminMessage).toBe(
        null,
      );
    });

    it('não envia status (nasce PENDENTE no banco)', async () => {
      ctx.artApproval.create.mockResolvedValue({ id: 'a1' });
      await ctx.service.create({ customizationId: 'c1' });
      expect(ctx.artApproval.create.mock.calls[0][0].data).not.toHaveProperty(
        'status',
      );
    });

    it('P2003 (personalização inexistente) vira 400', async () => {
      ctx.artApproval.create.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.create({ customizationId: 'nao-existe' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('P2002 vira 409', async () => {
      ctx.artApproval.create.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.create({ customizationId: 'c1' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('propaga erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.artApproval.create.mockRejectedValue(boom);
      await expect(ctx.service.create({ customizationId: 'c1' })).rejects.toBe(
        boom,
      );
    });

    it('propaga erro Prisma de código não mapeado', async () => {
      const err = prismaError('P2000');
      ctx.artApproval.create.mockRejectedValue(err);
      await expect(ctx.service.create({ customizationId: 'c1' })).rejects.toBe(
        err,
      );
    });
  });

  describe('update', () => {
    it('envia somente customizationId e adminMessage informados', async () => {
      ctx.artApproval.update.mockResolvedValue({ id: 'a1' });
      await ctx.service.update('a1', { adminMessage: 'Nova' });
      expect(ctx.artApproval.update).toHaveBeenCalledWith({
        where: { id: 'a1' },
        data: { adminMessage: 'Nova' },
      });
    });

    it('atualiza customizationId', async () => {
      ctx.artApproval.update.mockResolvedValue({ id: 'a1' });
      await ctx.service.update('a1', { customizationId: 'c2' });
      expect(ctx.artApproval.update.mock.calls[0][0].data).toEqual({
        customizationId: 'c2',
      });
    });

    it('permite limpar adminMessage com null', async () => {
      ctx.artApproval.update.mockResolvedValue({ id: 'a1' });
      await ctx.service.update('a1', { adminMessage: null });
      expect(ctx.artApproval.update.mock.calls[0][0].data).toEqual({
        adminMessage: null,
      });
    });

    it('dto vazio envia data vazio', async () => {
      ctx.artApproval.update.mockResolvedValue({ id: 'a1' });
      await ctx.service.update('a1', {});
      expect(ctx.artApproval.update.mock.calls[0][0].data).toEqual({});
    });

    it('ignora status e campos de resposta mesmo se vierem no dto', async () => {
      ctx.artApproval.update.mockResolvedValue({ id: 'a1' });
      await ctx.service.update('a1', {
        adminMessage: 'x',
        status: 'APROVADA',
        customerComment: 'oi',
      } as never);
      expect(ctx.artApproval.update.mock.calls[0][0].data).toEqual({
        adminMessage: 'x',
      });
    });

    it('P2025 vira 404', async () => {
      ctx.artApproval.update.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.update('x', { adminMessage: 'a' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('P2003 vira 400', async () => {
      ctx.artApproval.update.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.update('a1', { customizationId: 'nao-existe' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('P2002 vira 409', async () => {
      ctx.artApproval.update.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.update('a1', { customizationId: 'c2' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('propaga erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.artApproval.update.mockRejectedValue(boom);
      await expect(ctx.service.update('a1', {})).rejects.toBe(boom);
    });
  });

  describe('respond', () => {
    it('404 quando a prova não existe', async () => {
      ctx.artApproval.findUnique.mockResolvedValue(null);
      await expect(
        ctx.service.respond('x', { status: 'APROVADA' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(ctx.artApproval.updateMany).not.toHaveBeenCalled();
    });

    it.each(['APROVADA', 'AJUSTE_SOLICITADO'])(
      '409 se a prova já está %s',
      async (status) => {
        ctx.artApproval.findUnique.mockResolvedValue({ id: 'a1', status });
        await expect(
          ctx.service.respond('a1', { status: 'APROVADA' }),
        ).rejects.toThrow('Esta prova já foi respondida');
        expect(ctx.artApproval.updateMany).not.toHaveBeenCalled();
      },
    );

    it('aprova sem comentário: customerComment null e respondedAt preenchido', async () => {
      const aprovada = { id: 'a1', status: 'APROVADA' };
      ctx.artApproval.findUnique
        .mockResolvedValueOnce({ id: 'a1', status: 'PENDENTE' })
        .mockResolvedValueOnce(aprovada);
      ctx.artApproval.updateMany.mockResolvedValue({ count: 1 });
      const before = Date.now();
      const res = await ctx.service.respond('a1', { status: 'APROVADA' });
      const after = Date.now();
      expect(res).toBe(aprovada);
      const arg = ctx.artApproval.updateMany.mock.calls[0][0];
      expect(arg.where).toEqual({ id: 'a1', status: 'PENDENTE' });
      expect(arg.data.status).toBe('APROVADA');
      expect(arg.data.customerComment).toBeNull();
      expect(arg.data.respondedAt).toBeInstanceOf(Date);
      expect(arg.data.respondedAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(arg.data.respondedAt.getTime()).toBeLessThanOrEqual(after);
    });

    it('solicita ajuste com comentário e relê o registro atualizado', async () => {
      const ajustada = { id: 'a1', status: 'AJUSTE_SOLICITADO' };
      ctx.artApproval.findUnique
        .mockResolvedValueOnce({ id: 'a1', status: 'PENDENTE' })
        .mockResolvedValueOnce(ajustada);
      ctx.artApproval.updateMany.mockResolvedValue({ count: 1 });
      const res = await ctx.service.respond('a1', {
        status: 'AJUSTE_SOLICITADO',
        customerComment: 'Trocar a cor',
      });
      expect(res).toBe(ajustada);
      expect(ctx.artApproval.updateMany.mock.calls[0][0].data).toMatchObject({
        status: 'AJUSTE_SOLICITADO',
        customerComment: 'Trocar a cor',
      });
      expect(ctx.artApproval.findUnique).toHaveBeenCalledTimes(2);
    });

    it('409 quando updateMany afeta 0 linhas (corrida)', async () => {
      ctx.artApproval.findUnique.mockResolvedValue({
        id: 'a1',
        status: 'PENDENTE',
      });
      ctx.artApproval.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        ctx.service.respond('a1', { status: 'APROVADA' }),
      ).rejects.toThrow('Esta prova já foi respondida');
      expect(ctx.artApproval.findUnique).toHaveBeenCalledTimes(1);
    });

    it('nunca usa update comum (apenas updateMany condicional)', async () => {
      ctx.artApproval.findUnique.mockResolvedValue({
        id: 'a1',
        status: 'PENDENTE',
      });
      ctx.artApproval.updateMany.mockResolvedValue({ count: 1 });
      await ctx.service.respond('a1', { status: 'APROVADA' });
      expect(ctx.artApproval.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('remove e retorna o registro', async () => {
      ctx.artApproval.delete.mockResolvedValue({ id: 'a1' });
      await expect(ctx.service.remove('a1')).resolves.toEqual({ id: 'a1' });
      expect(ctx.artApproval.delete).toHaveBeenCalledWith({
        where: { id: 'a1' },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.artApproval.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('propaga erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.artApproval.delete.mockRejectedValue(boom);
      await expect(ctx.service.remove('a1')).rejects.toBe(boom);
    });
  });
});
