import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { NotificationsService } from './notifications.service.js';

function setup() {
  const notification = modelMock();
  const prisma = { notification, $transaction: vi.fn() };
  const service = new NotificationsService(prisma as unknown as PrismaService);
  return { service, prisma, notification };
}

describe('NotificationsService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('pagina, filtra por orderId/status/type e devolve { data, meta }', async () => {
      const { service, prisma, notification } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: '1' }], 45]);

      const res = await service.findAll({
        page: 2,
        limit: 20,
        orderId: 'o1',
        status: 'PENDENTE',
        type: 'PEDIDO_CONFIRMADO',
      });

      const where = {
        orderId: 'o1',
        status: 'PENDENTE',
        type: 'PEDIDO_CONFIRMADO',
      };
      expect(notification.findMany).toHaveBeenCalledWith({
        where,
        orderBy: { createdAt: 'desc' },
        skip: 20,
        take: 20,
      });
      expect(notification.count).toHaveBeenCalledWith({ where });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(res.data).toEqual([{ id: '1' }]);
      expect(res.meta).toMatchObject({
        total: 45,
        page: 2,
        limit: 20,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it('sem filtros usa where vazio', async () => {
      const { service, prisma, notification } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);

      const res = await service.findAll({ page: 1, limit: 10 });

      expect(notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {}, skip: 0, take: 10 }),
      );
      expect(notification.count).toHaveBeenCalledWith({ where: {} });
      expect(res.data).toEqual([]);
      expect(res.meta).toMatchObject({
        total: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('aplica somente o filtro informado', async () => {
      const { service, prisma, notification } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, limit: 20, status: 'FALHOU' });

      expect(notification.count).toHaveBeenCalledWith({
        where: { status: 'FALHOU' },
      });
    });
  });

  describe('findOne', () => {
    it('devolve a notificação encontrada', async () => {
      ctx.notification.findUnique.mockResolvedValue({ id: 'n1' });
      await expect(ctx.service.findOne('n1')).resolves.toEqual({ id: 'n1' });
      expect(ctx.notification.findUnique).toHaveBeenCalledWith({
        where: { id: 'n1' },
      });
    });

    it('lança 404 quando não existe', async () => {
      ctx.notification.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    const dto = {
      orderId: 'o1',
      type: 'PEDIDO_CONFIRMADO' as const,
      recipient: 'ana@exemplo.com',
      dedupeKey: 'confirmado:o1',
    };

    it('cria repassando os dados ao Prisma', async () => {
      ctx.notification.create.mockResolvedValue({ id: 'n1', ...dto });
      const res = await ctx.service.create(dto);
      expect(ctx.notification.create).toHaveBeenCalledWith({ data: dto });
      expect(res).toEqual({ id: 'n1', ...dto });
    });

    it('P2003 vira 400 (pedido inexistente)', async () => {
      ctx.notification.create.mockRejectedValue(prismaError('P2003'));
      await expect(ctx.service.create(dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('P2002 vira 409', async () => {
      ctx.notification.create.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.create(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('repassa erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.notification.create.mockRejectedValue(boom);
      await expect(ctx.service.create(dto)).rejects.toBe(boom);
    });

    it('repassa erro Prisma com código não mapeado', async () => {
      const err = prismaError('P2010');
      ctx.notification.create.mockRejectedValue(err);
      await expect(ctx.service.create(dto)).rejects.toBe(err);
    });
  });

  describe('update', () => {
    it('atualiza com where por id e data parcial', async () => {
      ctx.notification.update.mockResolvedValue({ id: 'n1' });
      await ctx.service.update('n1', { status: 'ENVIADO' });
      expect(ctx.notification.update).toHaveBeenCalledWith({
        where: { id: 'n1' },
        data: { status: 'ENVIADO' },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.notification.update.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.update('x', {})).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('P2003 vira 400', async () => {
      ctx.notification.update.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.update('n1', { orderId: 'inexistente' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('P2002 vira 409', async () => {
      ctx.notification.update.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.update('n1', {})).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('remove', () => {
    it('remove por id', async () => {
      ctx.notification.delete.mockResolvedValue({ id: 'n1' });
      await expect(ctx.service.remove('n1')).resolves.toEqual({ id: 'n1' });
      expect(ctx.notification.delete).toHaveBeenCalledWith({
        where: { id: 'n1' },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.notification.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('repassa erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.notification.delete.mockRejectedValue(boom);
      await expect(ctx.service.remove('x')).rejects.toBe(boom);
    });
  });

  describe('markSent', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-03-10T12:00:00.000Z'));
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('marca ENVIADO, define sentAt com a data atual e limpa error', async () => {
      ctx.notification.update.mockResolvedValue({ id: 'n1' });
      await ctx.service.markSent('n1');

      expect(ctx.notification.update).toHaveBeenCalledWith({
        where: { id: 'n1' },
        data: {
          status: 'ENVIADO',
          sentAt: new Date('2026-03-10T12:00:00.000Z'),
          error: null,
        },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.notification.update.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.markSent('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('markFailed', () => {
    it('marca FALHOU e grava a mensagem de erro', async () => {
      ctx.notification.update.mockResolvedValue({ id: 'n1' });
      await ctx.service.markFailed('n1', 'SMTP indisponível');

      expect(ctx.notification.update).toHaveBeenCalledWith({
        where: { id: 'n1' },
        data: { status: 'FALHOU', error: 'SMTP indisponível' },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.notification.update.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.markFailed('x', 'e')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
