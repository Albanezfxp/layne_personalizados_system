import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { ItemCustomizationsService } from './item-customizations.service.js';

function setup() {
  const itemCustomization = modelMock();
  const prisma = { itemCustomization, $transaction: vi.fn() };
  const service = new ItemCustomizationsService(
    prisma as unknown as PrismaService,
  );
  return { service, prisma, itemCustomization };
}

describe('ItemCustomizationsService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('lista sem filtro, ordenando por createdAt desc e paginando', async () => {
      const { service, prisma, itemCustomization } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'c1' }], 25]);
      const res = await service.findAll({ page: 2, limit: 10 });
      expect(itemCustomization.findMany).toHaveBeenCalledWith({
        where: undefined,
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      });
      expect(itemCustomization.count).toHaveBeenCalledWith({
        where: undefined,
      });
      expect(res.data).toEqual([{ id: 'c1' }]);
      expect(res.meta).toMatchObject({
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it('filtra por orderItemId em findMany e count', async () => {
      const { service, prisma, itemCustomization } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 20, orderItemId: 'oi1' });
      expect(itemCustomization.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { orderItemId: 'oi1' },
          skip: 0,
          take: 20,
        }),
      );
      expect(itemCustomization.count).toHaveBeenCalledWith({
        where: { orderItemId: 'oi1' },
      });
    });
  });

  describe('findOne', () => {
    it('retorna a personalização incluindo files e approvals', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue({ id: 'c1' });
      const res = await ctx.service.findOne('c1');
      expect(res).toEqual({ id: 'c1' });
      expect(ctx.itemCustomization.findUnique).toHaveBeenCalledWith({
        where: { id: 'c1' },
        include: { files: true, approvals: true },
      });
    });

    it('404 quando não encontra', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('findByOrderItem', () => {
    it('busca pelo orderItemId incluindo files e approvals', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue({ id: 'c1' });
      const res = await ctx.service.findByOrderItem('oi1');
      expect(res).toEqual({ id: 'c1' });
      expect(ctx.itemCustomization.findUnique).toHaveBeenCalledWith({
        where: { orderItemId: 'oi1' },
        include: { files: true, approvals: true },
      });
    });

    it('404 quando o item não possui personalização', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue(null);
      const promise = ctx.service.findByOrderItem('oi1');
      await expect(promise).rejects.toBeInstanceOf(NotFoundException);
      await expect(promise).rejects.toThrow(
        'Este item do pedido não possui personalização',
      );
    });
  });

  describe('create', () => {
    it('cria repassando os campos e sem designJson quando ausente', async () => {
      ctx.itemCustomization.create.mockResolvedValue({ id: 'c1' });
      const res = await ctx.service.create({
        orderItemId: 'oi1',
        mode: 'UPLOAD_SIMPLES',
        text: 'Oi',
        wantsArtApproval: false,
      });
      expect(res).toEqual({ id: 'c1' });
      const { data } = ctx.itemCustomization.create.mock.calls[0][0];
      expect(data).toEqual({
        orderItemId: 'oi1',
        mode: 'UPLOAD_SIMPLES',
        text: 'Oi',
        wantsArtApproval: false,
      });
      expect('designJson' in data).toBe(false);
    });

    it('repassa designJson como JSON no modo EDITOR_2D', async () => {
      ctx.itemCustomization.create.mockResolvedValue({ id: 'c1' });
      const design = { layers: [{ type: 'text', value: 'a' }] };
      await ctx.service.create({
        orderItemId: 'oi1',
        mode: 'EDITOR_2D',
        wantsArtApproval: true,
        designJson: design,
      });
      const { data } = ctx.itemCustomization.create.mock.calls[0][0];
      expect(data.designJson).toEqual(design);
      expect(data.wantsArtApproval).toBe(true);
    });

    it('designJson null explícito vira Prisma.DbNull', async () => {
      ctx.itemCustomization.create.mockResolvedValue({ id: 'c1' });
      await ctx.service.create({
        orderItemId: 'oi1',
        mode: 'EDITOR_2D',
        wantsArtApproval: false,
        designJson: null,
      });
      const { data } = ctx.itemCustomization.create.mock.calls[0][0];
      expect(data.designJson).toBe(Prisma.DbNull);
    });

    it('P2002 vira 409 (item já possui personalização)', async () => {
      ctx.itemCustomization.create.mockRejectedValue(prismaError('P2002'));
      const promise = ctx.service.create({
        orderItemId: 'oi1',
        mode: 'EDITOR_2D',
        wantsArtApproval: false,
      });
      await expect(promise).rejects.toBeInstanceOf(ConflictException);
      await expect(promise).rejects.toThrow(
        'Este item já possui personalização',
      );
    });

    it('P2003 vira 400 (item do pedido inexistente)', async () => {
      ctx.itemCustomization.create.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.create({
          orderItemId: 'nao-existe',
          mode: 'EDITOR_2D',
          wantsArtApproval: false,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('relança erros desconhecidos', async () => {
      const erro = new Error('falha');
      ctx.itemCustomization.create.mockRejectedValue(erro);
      await expect(
        ctx.service.create({
          orderItemId: 'oi1',
          mode: 'EDITOR_2D',
          wantsArtApproval: false,
        }),
      ).rejects.toBe(erro);
    });

    it('relança erro Prisma com código não mapeado', async () => {
      const erro = prismaError('P2000');
      ctx.itemCustomization.create.mockRejectedValue(erro);
      await expect(
        ctx.service.create({
          orderItemId: 'oi1',
          mode: 'EDITOR_2D',
          wantsArtApproval: false,
        }),
      ).rejects.toBe(erro);
    });
  });

  describe('update', () => {
    it('sem mode nem designJson não faz consulta extra', async () => {
      ctx.itemCustomization.update.mockResolvedValue({ id: 'c1' });
      await ctx.service.update('c1', { text: 'Novo' });
      expect(ctx.itemCustomization.findUnique).not.toHaveBeenCalled();
      expect(ctx.itemCustomization.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: { text: 'Novo' },
      });
    });

    it('não envia wantsArtApproval quando ausente do PATCH', async () => {
      ctx.itemCustomization.update.mockResolvedValue({ id: 'c1' });
      await ctx.service.update('c1', { notes: 'x' });
      const { data } = ctx.itemCustomization.update.mock.calls[0][0];
      expect('wantsArtApproval' in data).toBe(false);
    });

    it('404 quando só designJson vem e a personalização não existe', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue(null);
      await expect(
        ctx.service.update('x', { designJson: { a: 1 } }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(ctx.itemCustomization.update).not.toHaveBeenCalled();
    });

    it('404 quando só mode vem e a personalização não existe', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue(null);
      await expect(
        ctx.service.update('x', { mode: 'EDITOR_2D' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('consulta o modo atual selecionando apenas mode', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue({
        mode: 'EDITOR_2D',
      });
      ctx.itemCustomization.update.mockResolvedValue({ id: 'c1' });
      await ctx.service.update('c1', { designJson: { a: 1 } });
      expect(ctx.itemCustomization.findUnique).toHaveBeenCalledWith({
        where: { id: 'c1' },
        select: { mode: true },
      });
      const { data } = ctx.itemCustomization.update.mock.calls[0][0];
      expect(data.designJson).toEqual({ a: 1 });
    });

    it('400 ao enviar só designJson para item atual em UPLOAD_SIMPLES', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue({
        mode: 'UPLOAD_SIMPLES',
      });
      const promise = ctx.service.update('c1', { designJson: { a: 1 } });
      await expect(promise).rejects.toBeInstanceOf(BadRequestException);
      await expect(promise).rejects.toThrow(
        'O modo UPLOAD_SIMPLES não permite designJson',
      );
      expect(ctx.itemCustomization.update).not.toHaveBeenCalled();
    });

    it('permite designJson null explícito em item UPLOAD_SIMPLES (grava NULL)', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue({
        mode: 'UPLOAD_SIMPLES',
      });
      ctx.itemCustomization.update.mockResolvedValue({ id: 'c1' });
      await ctx.service.update('c1', { designJson: null });
      const { data } = ctx.itemCustomization.update.mock.calls[0][0];
      expect(data.designJson).toBe(Prisma.DbNull);
    });

    it('permite designJson ao mudar o modo para EDITOR_2D no mesmo PATCH', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue({
        mode: 'UPLOAD_SIMPLES',
      });
      ctx.itemCustomization.update.mockResolvedValue({ id: 'c1' });
      await ctx.service.update('c1', {
        mode: 'EDITOR_2D',
        designJson: { a: 1 },
      });
      const { data } = ctx.itemCustomization.update.mock.calls[0][0];
      expect(data).toEqual({ mode: 'EDITOR_2D', designJson: { a: 1 } });
    });

    it('400 ao enviar designJson mudando o modo para UPLOAD_SIMPLES', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue({
        mode: 'EDITOR_2D',
      });
      await expect(
        ctx.service.update('c1', {
          mode: 'UPLOAD_SIMPLES',
          designJson: { a: 1 },
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('trocar para UPLOAD_SIMPLES sem designJson limpa o existente (Prisma.DbNull)', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue({
        mode: 'EDITOR_2D',
      });
      ctx.itemCustomization.update.mockResolvedValue({ id: 'c1' });
      await ctx.service.update('c1', { mode: 'UPLOAD_SIMPLES' });
      const { data } = ctx.itemCustomization.update.mock.calls[0][0];
      expect(data.mode).toBe('UPLOAD_SIMPLES');
      expect(data.designJson).toBe(Prisma.DbNull);
    });

    it('trocar para EDITOR_2D sem designJson não mexe no designJson', async () => {
      ctx.itemCustomization.findUnique.mockResolvedValue({
        mode: 'UPLOAD_SIMPLES',
      });
      ctx.itemCustomization.update.mockResolvedValue({ id: 'c1' });
      await ctx.service.update('c1', { mode: 'EDITOR_2D' });
      const { data } = ctx.itemCustomization.update.mock.calls[0][0];
      expect(data).toEqual({ mode: 'EDITOR_2D' });
    });

    it('repassa wantsArtApproval explícito', async () => {
      ctx.itemCustomization.update.mockResolvedValue({ id: 'c1' });
      await ctx.service.update('c1', { wantsArtApproval: true });
      const { data } = ctx.itemCustomization.update.mock.calls[0][0];
      expect(data).toEqual({ wantsArtApproval: true });
    });

    it('P2025 vira 404', async () => {
      ctx.itemCustomization.update.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.update('x', { text: 'a' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('P2002 vira 409', async () => {
      ctx.itemCustomization.update.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.update('c1', { orderItemId: 'oi2' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('P2003 vira 400', async () => {
      ctx.itemCustomization.update.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.update('c1', { orderItemId: 'nao-existe' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('relança erros desconhecidos', async () => {
      const erro = new Error('falha');
      ctx.itemCustomization.update.mockRejectedValue(erro);
      await expect(ctx.service.update('c1', { text: 'a' })).rejects.toBe(erro);
    });
  });

  describe('remove', () => {
    it('remove pelo id e retorna o registro', async () => {
      ctx.itemCustomization.delete.mockResolvedValue({ id: 'c1' });
      const res = await ctx.service.remove('c1');
      expect(res).toEqual({ id: 'c1' });
      expect(ctx.itemCustomization.delete).toHaveBeenCalledWith({
        where: { id: 'c1' },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.itemCustomization.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('relança erros desconhecidos', async () => {
      const erro = new Error('falha');
      ctx.itemCustomization.delete.mockRejectedValue(erro);
      await expect(ctx.service.remove('c1')).rejects.toBe(erro);
    });
  });
});
