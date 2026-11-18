import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { AdminUsersService } from './admin-users.service.js';

const SAFE_SELECT = { id: true, email: true, createdAt: true };
const HASH_FORMAT = /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/;

function setup() {
  const adminUser = modelMock();
  const prisma = { adminUser, $transaction: vi.fn() };
  const service = new AdminUsersService(prisma as unknown as PrismaService);
  return { service, prisma, adminUser };
}

/** Gera um hash real via service.create, capturando o que foi enviado ao Prisma. */
async function makeHash(
  ctx: ReturnType<typeof setup>,
  password: string,
): Promise<string> {
  ctx.adminUser.create.mockResolvedValueOnce({ id: 'x' });
  await ctx.service.create({ email: 'x@x.com', password });
  const call = ctx.adminUser.create.mock.calls.at(-1)?.[0];
  return call.data.passwordHash as string;
}

describe('AdminUsersService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('pagina, ordena por createdAt desc e usa select seguro', async () => {
      const { service, prisma, adminUser } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'a1' }], 25]);
      const res = await service.findAll({ page: 2, limit: 10 });
      expect(adminUser.findMany).toHaveBeenCalledWith({
        select: SAFE_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      });
      expect(adminUser.count).toHaveBeenCalledWith();
      expect(res.data).toEqual([{ id: 'a1' }]);
      expect(res.meta).toMatchObject({
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it('retorna lista vazia com meta consistente', async () => {
      ctx.prisma.$transaction.mockResolvedValue([[], 0]);
      const res = await ctx.service.findAll({ page: 1, limit: 20 });
      expect(res.data).toEqual([]);
      expect(res.meta).toMatchObject({
        total: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('nunca seleciona passwordHash', async () => {
      ctx.prisma.$transaction.mockResolvedValue([[], 0]);
      await ctx.service.findAll({ page: 1, limit: 20 });
      const arg = ctx.adminUser.findMany.mock.calls[0]?.[0];
      expect(arg.select).not.toHaveProperty('passwordHash');
    });
  });

  describe('findOne', () => {
    it('retorna o usuário com select seguro', async () => {
      const user = { id: 'a1', email: 'a@b.com', createdAt: new Date() };
      ctx.adminUser.findUnique.mockResolvedValue(user);
      await expect(ctx.service.findOne('a1')).resolves.toBe(user);
      expect(ctx.adminUser.findUnique).toHaveBeenCalledWith({
        where: { id: 'a1' },
        select: SAFE_SELECT,
      });
    });

    it('404 quando não encontrado', async () => {
      ctx.adminUser.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('nope')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('armazena hash scrypt, nunca a senha em texto', async () => {
      const { service, adminUser } = ctx;
      adminUser.create.mockResolvedValue({ id: 'a1', email: 'a@b.com' });
      const res = await service.create({
        email: 'a@b.com',
        password: 'senhaSecreta1',
      });
      expect(res).toEqual({ id: 'a1', email: 'a@b.com' });
      const arg = adminUser.create.mock.calls[0]?.[0];
      expect(arg.select).toEqual(SAFE_SELECT);
      expect(arg.data.email).toBe('a@b.com');
      expect(arg.data).not.toHaveProperty('password');
      expect(arg.data.passwordHash).toMatch(HASH_FORMAT);
      expect(JSON.stringify(arg.data)).not.toContain('senhaSecreta1');
    });

    it('gera salt diferente a cada hash para a mesma senha', async () => {
      const h1 = await makeHash(ctx, 'mesmaSenha123');
      const h2 = await makeHash(ctx, 'mesmaSenha123');
      expect(h1).not.toBe(h2);
      expect(h1.split('$')[1]).not.toBe(h2.split('$')[1]);
    });

    it('409 quando o e-mail já existe (P2002)', async () => {
      ctx.adminUser.create.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.create({ email: 'a@b.com', password: '12345678' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('400 em referência inválida (P2003)', async () => {
      ctx.adminUser.create.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.create({ email: 'a@b.com', password: '12345678' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('404 em P2025', async () => {
      ctx.adminUser.create.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.create({ email: 'a@b.com', password: '12345678' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('repropaga erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.adminUser.create.mockRejectedValue(boom);
      await expect(
        ctx.service.create({ email: 'a@b.com', password: '12345678' }),
      ).rejects.toBe(boom);
    });

    it('repropaga erro Prisma com código não mapeado', async () => {
      const err = prismaError('P9999');
      ctx.adminUser.create.mockRejectedValue(err);
      await expect(
        ctx.service.create({ email: 'a@b.com', password: '12345678' }),
      ).rejects.toBe(err);
    });
  });

  describe('update', () => {
    it('atualiza apenas o e-mail sem tocar no hash', async () => {
      ctx.adminUser.update.mockResolvedValue({ id: 'a1' });
      await ctx.service.update('a1', { email: 'novo@b.com' });
      expect(ctx.adminUser.update).toHaveBeenCalledWith({
        where: { id: 'a1' },
        data: { email: 'novo@b.com' },
        select: SAFE_SELECT,
      });
    });

    it('refaz o hash quando a senha é enviada, sem gravar texto puro', async () => {
      ctx.adminUser.update.mockResolvedValue({ id: 'a1' });
      await ctx.service.update('a1', { password: 'novaSenha123' });
      const arg = ctx.adminUser.update.mock.calls[0]?.[0];
      expect(arg.data).not.toHaveProperty('email');
      expect(arg.data).not.toHaveProperty('password');
      expect(arg.data.passwordHash).toMatch(HASH_FORMAT);
      expect(JSON.stringify(arg.data)).not.toContain('novaSenha123');
      expect(arg.select).toEqual(SAFE_SELECT);
    });

    it('envia e-mail e hash juntos quando ambos são informados', async () => {
      ctx.adminUser.update.mockResolvedValue({ id: 'a1' });
      await ctx.service.update('a1', {
        email: 'n@b.com',
        password: 'novaSenha123',
      });
      const arg = ctx.adminUser.update.mock.calls[0]?.[0];
      expect(arg.data.email).toBe('n@b.com');
      expect(arg.data.passwordHash).toMatch(HASH_FORMAT);
    });

    it('dto vazio envia data vazia', async () => {
      ctx.adminUser.update.mockResolvedValue({ id: 'a1' });
      await ctx.service.update('a1', {});
      expect(ctx.adminUser.update.mock.calls[0]?.[0].data).toEqual({});
    });

    it('404 quando não existe (P2025)', async () => {
      ctx.adminUser.update.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.update('nope', { email: 'a@b.com' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('409 quando o e-mail já existe (P2002)', async () => {
      ctx.adminUser.update.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.update('a1', { email: 'a@b.com' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('400 em P2003', async () => {
      ctx.adminUser.update.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.update('a1', { email: 'a@b.com' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('repropaga erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.adminUser.update.mockRejectedValue(boom);
      await expect(ctx.service.update('a1', {})).rejects.toBe(boom);
    });
  });

  describe('remove', () => {
    it('remove e retorna o usuário com select seguro', async () => {
      const user = { id: 'a1', email: 'a@b.com', createdAt: new Date() };
      ctx.adminUser.delete.mockResolvedValue(user);
      await expect(ctx.service.remove('a1')).resolves.toBe(user);
      expect(ctx.adminUser.delete).toHaveBeenCalledWith({
        where: { id: 'a1' },
        select: SAFE_SELECT,
      });
    });

    it('404 quando não existe (P2025)', async () => {
      ctx.adminUser.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('nope')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('400 quando há referências (P2003)', async () => {
      ctx.adminUser.delete.mockRejectedValue(prismaError('P2003'));
      await expect(ctx.service.remove('a1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('409 em P2002', async () => {
      ctx.adminUser.delete.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.remove('a1')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('repropaga erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.adminUser.delete.mockRejectedValue(boom);
      await expect(ctx.service.remove('a1')).rejects.toBe(boom);
    });
  });

  describe('verifyPassword', () => {
    const createdAt = new Date('2024-01-01');

    async function withUser(password: string) {
      const passwordHash = await makeHash(ctx, password);
      ctx.adminUser.findUnique.mockResolvedValue({
        id: 'a1',
        email: 'a@b.com',
        passwordHash,
        createdAt,
      });
    }

    it('retorna o usuário sem hash para a senha correta', async () => {
      await withUser('senhaCorreta1');
      const res = await ctx.service.verifyPassword('a@b.com', 'senhaCorreta1');
      expect(res).toEqual({ id: 'a1', email: 'a@b.com', createdAt });
      expect(res).not.toHaveProperty('passwordHash');
    });

    it('normaliza o e-mail (trim + lowercase) na busca', async () => {
      await withUser('senhaCorreta1');
      await ctx.service.verifyPassword('  A@B.COM ', 'senhaCorreta1');
      expect(ctx.adminUser.findUnique).toHaveBeenLastCalledWith({
        where: { email: 'a@b.com' },
      });
    });

    it('retorna null para senha errada', async () => {
      await withUser('senhaCorreta1');
      await expect(
        ctx.service.verifyPassword('a@b.com', 'senhaErrada1'),
      ).resolves.toBeNull();
    });

    it('retorna null para e-mail inexistente', async () => {
      ctx.adminUser.findUnique.mockResolvedValue(null);
      await expect(
        ctx.service.verifyPassword('x@y.com', 'qualquer123'),
      ).resolves.toBeNull();
    });

    it('retorna null quando o hash armazenado tem formato inválido', async () => {
      for (const passwordHash of [
        '',
        'texto-puro',
        'bcrypt$aa$bb',
        'scrypt$aa',
      ]) {
        ctx.adminUser.findUnique.mockResolvedValue({
          id: 'a1',
          email: 'a@b.com',
          passwordHash,
          createdAt,
        });
        await expect(
          ctx.service.verifyPassword('a@b.com', 'texto-puro'),
        ).resolves.toBeNull();
      }
    });

    it('retorna null quando o hash tem tamanho diferente do esperado', async () => {
      ctx.adminUser.findUnique.mockResolvedValue({
        id: 'a1',
        email: 'a@b.com',
        passwordHash: 'scrypt$aabb$ccdd',
        createdAt,
      });
      await expect(
        ctx.service.verifyPassword('a@b.com', 'qualquer123'),
      ).resolves.toBeNull();
    });

    it('após update de senha, a nova senha valida e a antiga não', async () => {
      ctx.adminUser.update.mockResolvedValue({ id: 'a1' });
      await ctx.service.update('a1', { password: 'senhaNova123' });
      const newHash = ctx.adminUser.update.mock.calls[0]?.[0].data
        .passwordHash as string;
      ctx.adminUser.findUnique.mockResolvedValue({
        id: 'a1',
        email: 'a@b.com',
        passwordHash: newHash,
        createdAt,
      });
      await expect(
        ctx.service.verifyPassword('a@b.com', 'senhaNova123'),
      ).resolves.not.toBeNull();
      await expect(
        ctx.service.verifyPassword('a@b.com', 'senhaAntiga1'),
      ).resolves.toBeNull();
    });
  });
});
