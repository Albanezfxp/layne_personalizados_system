import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { CustomersService } from './customers.service.js';

function setup() {
  const customer = modelMock();
  const prisma = { customer, $transaction: vi.fn() };
  const service = new CustomersService(prisma as unknown as PrismaService);
  return { service, prisma, customer };
}

const input = {
  name: 'Maria',
  email: 'maria@exemplo.com',
  whatsapp: '11988887777',
};

describe('CustomersService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('sem q usa where vazio, ordena por createdAt desc e pagina', async () => {
      const { service, prisma, customer } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'c1' }], 45]);
      const res = await service.findAll({ page: 2, limit: 10 });
      expect(customer.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      });
      expect(customer.count).toHaveBeenCalledWith({ where: {} });
      expect(res.data).toEqual([{ id: 'c1' }]);
      expect(res.meta).toMatchObject({
        total: 45,
        page: 2,
        limit: 10,
        totalPages: 5,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it('q vazio ("") é tratado como sem filtro', async () => {
      const { service, prisma, customer } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 20, q: '' });
      expect(customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
    });

    it('q com texto busca por nome/e-mail (insensitive) e whatsapp só se houver dígitos', async () => {
      const { service, prisma, customer } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 20, q: 'maria' });
      const expected = {
        OR: [
          { name: { contains: 'maria', mode: 'insensitive' } },
          { email: { contains: 'maria', mode: 'insensitive' } },
        ],
      };
      expect(customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expected }),
      );
      expect(customer.count).toHaveBeenCalledWith({ where: expected });
    });

    it('q com dígitos inclui busca de whatsapp pelos dígitos de q', async () => {
      const { service, prisma, customer } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 20, q: '(11) 98888' });
      const expected = {
        OR: [
          { name: { contains: '(11) 98888', mode: 'insensitive' } },
          { email: { contains: '(11) 98888', mode: 'insensitive' } },
          { whatsapp: { contains: '1198888' } },
        ],
      };
      expect(customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expected }),
      );
      expect(customer.count).toHaveBeenCalledWith({ where: expected });
    });

    it('retorna meta coerente quando não há resultados', async () => {
      ctx.prisma.$transaction.mockResolvedValue([[], 0]);
      const res = await ctx.service.findAll({ page: 1, limit: 20 });
      expect(res.meta).toMatchObject({
        total: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });
  });

  describe('findOne', () => {
    it('retorna o cliente encontrado', async () => {
      ctx.customer.findUnique.mockResolvedValue({ id: 'c1' });
      await expect(ctx.service.findOne('c1')).resolves.toEqual({ id: 'c1' });
      expect(ctx.customer.findUnique).toHaveBeenCalledWith({
        where: { id: 'c1' },
      });
    });

    it('404 quando não existe', async () => {
      ctx.customer.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('cria passando os dados ao Prisma', async () => {
      ctx.customer.create.mockResolvedValue({ id: 'c1', ...input });
      const res = await ctx.service.create(input);
      expect(ctx.customer.create).toHaveBeenCalledWith({ data: input });
      expect(res).toMatchObject({ id: 'c1' });
    });

    it('P2002 (e-mail duplicado) vira 409', async () => {
      ctx.customer.create.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.create(input)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('relança erros desconhecidos', async () => {
      const err = new Error('falha');
      ctx.customer.create.mockRejectedValue(err);
      await expect(ctx.service.create(input)).rejects.toBe(err);
    });

    it('relança erro Prisma com código não mapeado', async () => {
      const err = prismaError('P9999');
      ctx.customer.create.mockRejectedValue(err);
      await expect(ctx.service.create(input)).rejects.toBe(err);
    });
  });

  describe('update', () => {
    it('atualiza por id com os dados parciais', async () => {
      ctx.customer.update.mockResolvedValue({ id: 'c1', name: 'Nova' });
      await ctx.service.update('c1', { name: 'Nova' });
      expect(ctx.customer.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: { name: 'Nova' },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.customer.update.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.update('x', { name: 'Nova' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('P2002 vira 409', async () => {
      ctx.customer.update.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.update('c1', { email: 'a@b.com' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('remove', () => {
    it('exclui por id e retorna o registro', async () => {
      ctx.customer.delete.mockResolvedValue({ id: 'c1' });
      await expect(ctx.service.remove('c1')).resolves.toEqual({ id: 'c1' });
      expect(ctx.customer.delete).toHaveBeenCalledWith({ where: { id: 'c1' } });
    });

    it('P2025 vira 404', async () => {
      ctx.customer.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('P2003 (cliente com pedidos) vira 400', async () => {
      ctx.customer.delete.mockRejectedValue(prismaError('P2003'));
      await expect(ctx.service.remove('c1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('upsertByEmail', () => {
    it('faz upsert pelo e-mail, criando com todos os dados e atualizando só nome/whatsapp', async () => {
      ctx.customer.upsert.mockResolvedValue({ id: 'c1', ...input });
      const res = await ctx.service.upsertByEmail(input);
      expect(ctx.customer.upsert).toHaveBeenCalledWith({
        where: { email: 'maria@exemplo.com' },
        create: input,
        update: { name: 'Maria', whatsapp: '11988887777' },
      });
      expect(res).toMatchObject({ id: 'c1' });
    });

    it('não inclui o e-mail no update', async () => {
      ctx.customer.upsert.mockResolvedValue({ id: 'c1' });
      await ctx.service.upsertByEmail(input);
      const { update } = ctx.customer.upsert.mock.calls[0][0];
      expect(update).not.toHaveProperty('email');
    });

    it('P2002 (corrida de criação) vira 409', async () => {
      ctx.customer.upsert.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.upsertByEmail(input)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('relança erros desconhecidos', async () => {
      const err = new Error('boom');
      ctx.customer.upsert.mockRejectedValue(err);
      await expect(ctx.service.upsertByEmail(input)).rejects.toBe(err);
    });
  });
});
