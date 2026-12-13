import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { ArtFilesService } from './art-files.service.js';

function setup() {
  const artFile = modelMock();
  const itemCustomization = { findUnique: vi.fn() };
  const prisma = { artFile, itemCustomization, $transaction: vi.fn() };
  const storage = {
    promoverRascunho: vi.fn(),
    gerarUrlDownload: vi.fn(),
    gerarUrlPreview: vi.fn(),
  };
  const service = new ArtFilesService(
    prisma as unknown as PrismaService,
    storage as never,
  );
  return { service, prisma, artFile, itemCustomization, storage };
}

const dto = {
  customizationId: 'c1',
  type: 'ORIGINAL',
  storagePath: 'art/c1/original.png',
  mimeType: 'image/png',
  sizeBytes: 1024,
  width: 100,
  height: 200,
} as never;

describe('ArtFilesService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('sem filtros usa where vazio, ordena por createdAt desc e pagina', async () => {
      const { service, prisma, artFile } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'a1' }], 1]);
      const res = await service.findAll({ page: 1, limit: 20 } as never);
      expect(artFile.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      });
      expect(artFile.count).toHaveBeenCalledWith({ where: {} });
      expect(res.data).toEqual([{ id: 'a1' }]);
      expect(res.meta).toMatchObject({ total: 1, page: 1, limit: 20 });
    });

    it('filtra por customizationId e type', async () => {
      const { service, prisma, artFile } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({
        page: 1,
        limit: 10,
        customizationId: 'c1',
        type: 'PREVIEW',
      } as never);
      const where = { customizationId: 'c1', type: 'PREVIEW' };
      expect(artFile.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );
      expect(artFile.count).toHaveBeenCalledWith({ where });
    });

    it('filtra só por type', async () => {
      const { service, prisma, artFile } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 10, type: 'FINAL_HD' } as never);
      expect(artFile.count).toHaveBeenCalledWith({
        where: { type: 'FINAL_HD' },
      });
    });

    it('calcula skip/take e meta para páginas seguintes', async () => {
      const { service, prisma, artFile } = ctx;
      prisma.$transaction.mockResolvedValue([[], 25]);
      const res = await service.findAll({ page: 2, limit: 10 } as never);
      expect(artFile.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 10 }),
      );
      expect(res.meta).toMatchObject({
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });
  });

  describe('findOne', () => {
    it('retorna o arquivo de arte', async () => {
      ctx.artFile.findUnique.mockResolvedValue({ id: 'a1' });
      await expect(ctx.service.findOne('a1')).resolves.toEqual({ id: 'a1' });
      expect(ctx.artFile.findUnique).toHaveBeenCalledWith({
        where: { id: 'a1' },
      });
    });

    it('404 quando não encontra', async () => {
      ctx.artFile.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('cria repassando os dados ao Prisma', async () => {
      ctx.artFile.create.mockResolvedValue({ id: 'a1' });
      await expect(ctx.service.create(dto)).resolves.toEqual({ id: 'a1' });
      expect(ctx.artFile.create).toHaveBeenCalledWith({ data: dto });
    });

    it('P2002 vira 409', async () => {
      ctx.artFile.create.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.create(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('P2003 (personalização inexistente) vira 400', async () => {
      ctx.artFile.create.mockRejectedValue(prismaError('P2003'));
      await expect(ctx.service.create(dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('repassa erros desconhecidos sem converter', async () => {
      const err = new Error('boom');
      ctx.artFile.create.mockRejectedValue(err);
      await expect(ctx.service.create(dto)).rejects.toBe(err);
    });

    it('repassa erro Prisma com código não mapeado', async () => {
      const err = prismaError('P2999');
      ctx.artFile.create.mockRejectedValue(err);
      await expect(ctx.service.create(dto)).rejects.toBe(err);
    });
  });

  describe('update', () => {
    it('atualiza com where por id e os dados parciais', async () => {
      ctx.artFile.update.mockResolvedValue({ id: 'a1' });
      await ctx.service.update('a1', { width: 50 } as never);
      expect(ctx.artFile.update).toHaveBeenCalledWith({
        where: { id: 'a1' },
        data: { width: 50 },
      });
    });

    it('P2025 vira 404', async () => {
      ctx.artFile.update.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.update('x', {})).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('P2002 vira 409', async () => {
      ctx.artFile.update.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.update('a1', {})).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('P2003 vira 400', async () => {
      ctx.artFile.update.mockRejectedValue(prismaError('P2003'));
      await expect(
        ctx.service.update('a1', { customizationId: 'nope' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('repassa erros desconhecidos', async () => {
      const err = new Error('boom');
      ctx.artFile.update.mockRejectedValue(err);
      await expect(ctx.service.update('a1', {})).rejects.toBe(err);
    });
  });

  describe('remove', () => {
    it('remove por id e retorna o registro', async () => {
      ctx.artFile.delete.mockResolvedValue({ id: 'a1' });
      await expect(ctx.service.remove('a1')).resolves.toEqual({ id: 'a1' });
      expect(ctx.artFile.delete).toHaveBeenCalledWith({ where: { id: 'a1' } });
    });

    it('P2025 vira 404', async () => {
      ctx.artFile.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('repassa erros desconhecidos', async () => {
      const err = new Error('boom');
      ctx.artFile.delete.mockRejectedValue(err);
      await expect(ctx.service.remove('a1')).rejects.toBe(err);
    });
  });

  describe('createFromRascunho', () => {
    const entrada = {
      customizationId: 'c1',
      type: 'FINAL_HD',
      chaveRascunho: 'rascunhos/0b9f6d3e-5c1a-4a8e-9b7d-2f1c3d4e5f60.png',
      width: 2000,
      height: 1000,
    } as never;

    it('promove o rascunho para o pedido e grava o ArtFile com dados reais do R2', async () => {
      const { service, itemCustomization, storage, artFile } = ctx;
      itemCustomization.findUnique.mockResolvedValue({
        orderItem: { orderId: 'ped1' },
      });
      storage.promoverRascunho.mockResolvedValue({
        chave: 'artes/ped1/x.png',
        contentType: 'image/png',
        tamanho: 555,
      });
      artFile.create.mockResolvedValue({ id: 'a1' });
      await service.createFromRascunho(entrada);
      expect(storage.promoverRascunho).toHaveBeenCalledWith(
        'rascunhos/0b9f6d3e-5c1a-4a8e-9b7d-2f1c3d4e5f60.png',
        'ped1',
      );
      expect(artFile.create).toHaveBeenCalledWith({
        data: {
          customizationId: 'c1',
          type: 'FINAL_HD',
          storagePath: 'artes/ped1/x.png',
          mimeType: 'image/png',
          sizeBytes: 555,
          width: 2000,
          height: 1000,
        },
      });
    });

    it('rejeita personalização inexistente sem mexer no storage', async () => {
      const { service, itemCustomization, storage } = ctx;
      itemCustomization.findUnique.mockResolvedValue(null);
      await expect(service.createFromRascunho(entrada)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(storage.promoverRascunho).not.toHaveBeenCalled();
    });
  });

  describe('urlDownload', () => {
    it('gera URL assinada do storagePath', async () => {
      const { service, artFile, storage } = ctx;
      artFile.findUnique.mockResolvedValue({
        id: 'a1',
        storagePath: 'artes/p/x.png',
        mimeType: 'image/png',
      });
      storage.gerarUrlDownload.mockResolvedValue({
        url: 'https://r2/x',
        expiraEm: new Date(),
      });
      const res = await service.urlDownload('a1');
      expect(storage.gerarUrlDownload).toHaveBeenCalledWith('artes/p/x.png');
      expect(res.url).toBe('https://r2/x');
    });

    it.each(['FINAL_HD', 'ORIGINAL'])(
      '%s continua com a URL curta, sem cache',
      async (type) => {
        const { service, artFile, storage } = ctx;
        artFile.findUnique.mockResolvedValue({
          id: 'a1',
          type,
          storagePath: 'artes/p/x.png',
        });
        storage.gerarUrlDownload.mockResolvedValue({ url: 'https://r2/hd' });
        await service.urlDownload('a1');
        expect(storage.gerarUrlPreview).not.toHaveBeenCalled();
        expect(storage.gerarUrlDownload).toHaveBeenCalledWith('artes/p/x.png');
      },
    );

    it('PREVIEW recebe a URL estável, com a validade que resta', async () => {
      const { service, artFile, storage } = ctx;
      artFile.findUnique.mockResolvedValue({
        id: 'a2',
        type: 'PREVIEW',
        storagePath: 'artes/p/p.webp',
        mimeType: 'image/webp',
      });
      storage.gerarUrlPreview.mockResolvedValue({
        url: 'https://r2/p',
        expiraEm: new Date(),
        validaPorSegundos: 420,
      });
      const res = await service.urlDownload('a2');
      expect(storage.gerarUrlPreview).toHaveBeenCalledWith('artes/p/p.webp');
      expect(storage.gerarUrlDownload).not.toHaveBeenCalled();
      expect(res).toMatchObject({
        url: 'https://r2/p',
        validaPorSegundos: 420,
        mimeType: 'image/webp',
      });
    });
  });
});
