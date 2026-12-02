import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { ProductsService } from './products.service.js';

function setup() {
  const product = modelMock();
  const prisma = { product, $transaction: vi.fn() };
  const service = new ProductsService(prisma as unknown as PrismaService);
  return { service, prisma, product };
}

function p2002(target?: string[] | string) {
  return new Prisma.PrismaClientKnownRequestError('erro simulado', {
    code: 'P2002',
    clientVersion: 'test',
    meta: target === undefined ? undefined : { target },
  });
}

describe('ProductsService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('lista sem filtros, ordenando por createdAt desc e paginando', async () => {
      const { service, prisma, product } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'p1' }], 1]);
      const res = await service.findAll({ page: 1, limit: 20 });
      expect(product.findMany).toHaveBeenCalledWith({
        where: {},
        include: { category: true },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      });
      expect(product.count).toHaveBeenCalledWith({ where: {} });
      expect(res.data).toEqual([{ id: 'p1' }]);
      expect(res.meta).toEqual({
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('aplica skip/take conforme a página', async () => {
      const { service, prisma, product } = ctx;
      prisma.$transaction.mockResolvedValue([[], 45]);
      const res = await service.findAll({ page: 3, limit: 10 });
      expect(product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 20, take: 10 }),
      );
      expect(res.meta.totalPages).toBe(5);
      expect(res.meta.hasNextPage).toBe(true);
      expect(res.meta.hasPreviousPage).toBe(true);
    });

    it('aplica todos os filtros no where (findMany e count)', async () => {
      const { service, prisma, product } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({
        page: 1,
        limit: 10,
        categoryId: 'c1',
        active: true,
        isCustomizable: false,
        q: 'caneca',
      });
      const where = {
        categoryId: 'c1',
        active: true,
        isCustomizable: false,
        name: { contains: 'caneca', mode: 'insensitive' },
      };
      expect(product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );
      expect(product.count).toHaveBeenCalledWith({ where });
    });

    it('mantém filtros booleanos false (não os descarta)', async () => {
      const { service, prisma, product } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({
        page: 1,
        limit: 10,
        active: false,
        isCustomizable: false,
      });
      expect(product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { active: false, isCustomizable: false },
        }),
      );
    });

    it('ignora q vazio', async () => {
      const { service, prisma, product } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 10, q: '' });
      expect(product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
    });
  });

  describe('findOne', () => {
    it('retorna o produto com detalhes', async () => {
      ctx.product.findUnique.mockResolvedValue({ id: 'p1' });
      const res = await ctx.service.findOne('p1');
      expect(res).toEqual({ id: 'p1' });
      expect(ctx.product.findUnique).toHaveBeenCalledWith({
        where: { id: 'p1' },
        include: {
          category: true,
          variants: true,
          images: { orderBy: { order: 'asc' } },
          designTemplates: true,
        },
      });
    });

    it('404 quando não encontra', async () => {
      ctx.product.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('findBySlug', () => {
    it('retorna o produto pelo slug', async () => {
      ctx.product.findUnique.mockResolvedValue({ id: 'p1', slug: 'caneca' });
      const res = await ctx.service.findBySlug('caneca');
      expect(res).toEqual({ id: 'p1', slug: 'caneca' });
      expect(ctx.product.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { slug: 'caneca' } }),
      );
    });

    it('404 quando não encontra', async () => {
      ctx.product.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findBySlug('nada')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    const base = {
      name: 'Caneca',
      basePrice: '29.90',
      categoryId: 'c1',
      artKey: 'caneca',
    };

    it('gera slug a partir do nome (minúsculas, sem acentos, hífens)', async () => {
      ctx.product.findMany.mockResolvedValue([]);
      ctx.product.create.mockResolvedValue({ id: 'p1' });
      await ctx.service.create({
        ...base,
        name: 'Caneca Térmica 325ml!',
      });
      expect(ctx.product.findMany).toHaveBeenCalledWith({
        where: { slug: { startsWith: 'caneca-termica-325ml' } },
        select: { slug: true },
      });
      const { data } = ctx.product.create.mock.calls[0][0];
      expect(data.slug).toBe('caneca-termica-325ml');
    });

    it('usa "produto" quando o nome não gera nenhum caractere válido', async () => {
      ctx.product.findMany.mockResolvedValue([]);
      ctx.product.create.mockResolvedValue({ id: 'p1' });
      await ctx.service.create({ ...base, name: '!!!' });
      const { data } = ctx.product.create.mock.calls[0][0];
      expect(data.slug).toBe('produto');
    });

    it('resolve colisão com sufixo -2', async () => {
      ctx.product.findMany.mockResolvedValue([{ slug: 'caneca' }]);
      ctx.product.create.mockResolvedValue({ id: 'p1' });
      await ctx.service.create(base);
      expect(ctx.product.create.mock.calls[0][0].data.slug).toBe('caneca-2');
    });

    it('resolve colisão com sufixo -3 quando -2 também existe', async () => {
      ctx.product.findMany.mockResolvedValue([
        { slug: 'caneca' },
        { slug: 'caneca-2' },
        { slug: 'caneca-azul' },
      ]);
      ctx.product.create.mockResolvedValue({ id: 'p1' });
      await ctx.service.create(base);
      expect(ctx.product.create.mock.calls[0][0].data.slug).toBe('caneca-3');
    });

    it('não adiciona sufixo se só existem slugs com o mesmo prefixo', async () => {
      ctx.product.findMany.mockResolvedValue([{ slug: 'caneca-azul' }]);
      ctx.product.create.mockResolvedValue({ id: 'p1' });
      await ctx.service.create(base);
      expect(ctx.product.create.mock.calls[0][0].data.slug).toBe('caneca');
    });

    it('usa o slug informado sem consultar colisões', async () => {
      ctx.product.create.mockResolvedValue({ id: 'p1' });
      await ctx.service.create({ ...base, slug: 'meu-slug' });
      expect(ctx.product.findMany).not.toHaveBeenCalled();
      expect(ctx.product.create.mock.calls[0][0].data.slug).toBe('meu-slug');
    });

    it('passa os valores ao Prisma, normalizando opcionais para null', async () => {
      ctx.product.findMany.mockResolvedValue([]);
      ctx.product.create.mockResolvedValue({ id: 'p1' });
      const res = await ctx.service.create({
        ...base,
        active: false,
        isCustomizable: true,
      });
      expect(res).toEqual({ id: 'p1' });
      expect(ctx.product.create).toHaveBeenCalledWith({
        data: {
          name: 'Caneca',
          slug: 'caneca',
          description: null,
          basePrice: '29.90',
          active: false,
          isCustomizable: true,
          artKey: 'caneca',
          capacity: null,
          highlight: null,
          variantLabel: null,
          position: undefined,
          externalCode: null,
          categoryId: 'c1',
        },
        include: expect.objectContaining({ category: true, variants: true }),
      });
    });

    it('repassa description e externalCode quando informados', async () => {
      ctx.product.create.mockResolvedValue({ id: 'p1' });
      await ctx.service.create({
        ...base,
        slug: 's',
        description: 'Desc',
        externalCode: 'EXT-1',
      });
      const { data } = ctx.product.create.mock.calls[0][0];
      expect(data.description).toBe('Desc');
      expect(data.externalCode).toBe('EXT-1');
    });

    it('409 com mensagem de slug em P2002 sem meta', async () => {
      ctx.product.create.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.create({ ...base, slug: 'existente' }),
      ).rejects.toThrow(
        new ConflictException('Já existe um produto com este slug'),
      );
    });

    it('409 com mensagem de slug quando target é slug', async () => {
      ctx.product.create.mockRejectedValue(p2002(['slug']));
      await expect(
        ctx.service.create({ ...base, slug: 'existente' }),
      ).rejects.toThrow('Já existe um produto com este slug');
    });

    it('409 com mensagem de código externo quando target é externalCode (array)', async () => {
      ctx.product.create.mockRejectedValue(p2002(['externalCode']));
      const promise = ctx.service.create({ ...base, slug: 's' });
      await expect(promise).rejects.toBeInstanceOf(ConflictException);
      await expect(promise).rejects.toThrow(
        'Já existe um produto com este código externo',
      );
    });

    it('409 com mensagem de código externo quando target é string', async () => {
      ctx.product.create.mockRejectedValue(p2002('Product_externalCode_key'));
      await expect(ctx.service.create({ ...base, slug: 's' })).rejects.toThrow(
        'Já existe um produto com este código externo',
      );
    });

    it('400 em P2003 (categoria inexistente)', async () => {
      ctx.product.create.mockRejectedValue(prismaError('P2003'));
      const promise = ctx.service.create({ ...base, slug: 's' });
      await expect(promise).rejects.toBeInstanceOf(BadRequestException);
      await expect(promise).rejects.toThrow(
        'Categoria inválida: ela não existe',
      );
    });

    it('repropaga erros desconhecidos', async () => {
      const err = new Error('boom');
      ctx.product.create.mockRejectedValue(err);
      await expect(ctx.service.create({ ...base, slug: 's' })).rejects.toBe(
        err,
      );
    });

    it('repropaga erro Prisma com código não tratado', async () => {
      const err = prismaError('P9999');
      ctx.product.create.mockRejectedValue(err);
      await expect(ctx.service.create({ ...base, slug: 's' })).rejects.toBe(
        err,
      );
    });
  });

  describe('update', () => {
    it('atualiza e retorna com detalhes', async () => {
      ctx.product.update.mockResolvedValue({ id: 'p1', name: 'Novo' });
      const res = await ctx.service.update('p1', { name: 'Novo' });
      expect(res).toEqual({ id: 'p1', name: 'Novo' });
      const arg = ctx.product.update.mock.calls[0][0];
      expect(arg.where).toEqual({ id: 'p1' });
      expect(arg.data.name).toBe('Novo');
      expect(arg.include).toEqual(
        expect.objectContaining({ category: true, designTemplates: true }),
      );
    });

    it('update parcial deixa campos não informados como undefined', async () => {
      ctx.product.update.mockResolvedValue({ id: 'p1' });
      await ctx.service.update('p1', { active: false });
      const { data } = ctx.product.update.mock.calls[0][0];
      expect(data.active).toBe(false);
      expect(data.name).toBeUndefined();
      expect(data.slug).toBeUndefined();
      expect(data.basePrice).toBeUndefined();
      expect(data.categoryId).toBeUndefined();
    });

    it('permite limpar description e externalCode com null', async () => {
      ctx.product.update.mockResolvedValue({ id: 'p1' });
      await ctx.service.update('p1', { description: null, externalCode: null });
      const { data } = ctx.product.update.mock.calls[0][0];
      expect(data.description).toBeNull();
      expect(data.externalCode).toBeNull();
    });

    it('404 em P2025', async () => {
      ctx.product.update.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.update('x', { name: 'a' })).rejects.toThrow(
        new NotFoundException('Produto não encontrado'),
      );
    });

    it('409 de slug em P2002', async () => {
      ctx.product.update.mockRejectedValue(p2002(['slug']));
      await expect(ctx.service.update('p1', { slug: 'a' })).rejects.toThrow(
        'Já existe um produto com este slug',
      );
    });

    it('409 de código externo em P2002', async () => {
      ctx.product.update.mockRejectedValue(p2002(['externalCode']));
      await expect(
        ctx.service.update('p1', { externalCode: 'X' }),
      ).rejects.toThrow('Já existe um produto com este código externo');
    });

    it('400 em P2003 (categoria inválida)', async () => {
      ctx.product.update.mockRejectedValue(prismaError('P2003'));
      const promise = ctx.service.update('p1', { categoryId: 'zzz' });
      await expect(promise).rejects.toBeInstanceOf(BadRequestException);
      await expect(promise).rejects.toThrow(
        'Categoria inválida: ela não existe',
      );
    });

    it('repropaga erros desconhecidos', async () => {
      const err = new Error('boom');
      ctx.product.update.mockRejectedValue(err);
      await expect(ctx.service.update('p1', {})).rejects.toBe(err);
    });
  });

  describe('remove', () => {
    it('exclui o produto', async () => {
      ctx.product.delete.mockResolvedValue({ id: 'p1' });
      const res = await ctx.service.remove('p1');
      expect(res).toEqual({ id: 'p1' });
      expect(ctx.product.delete).toHaveBeenCalledWith({ where: { id: 'p1' } });
    });

    it('404 em P2025', async () => {
      ctx.product.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('400 em P2003 sugerindo desativar o produto', async () => {
      ctx.product.delete.mockRejectedValue(prismaError('P2003'));
      const promise = ctx.service.remove('p1');
      await expect(promise).rejects.toBeInstanceOf(BadRequestException);
      await expect(promise).rejects.toThrow(/Desative-o em vez de excluir/);
      await expect(promise).rejects.toThrow(/pedidos/);
    });

    it('repropaga erros desconhecidos', async () => {
      const err = new Error('boom');
      ctx.product.delete.mockRejectedValue(err);
      await expect(ctx.service.remove('p1')).rejects.toBe(err);
    });
  });
});

describe('ProductsService.painel', () => {
  function montar() {
    const product = modelMock();
    const orderItem = { groupBy: vi.fn() };
    const service = new ProductsService({
      product,
      orderItem,
    } as unknown as PrismaService);
    return { service, product, orderItem };
  }

  const caneca = {
    id: 'p1',
    name: 'Caneca de porcelana',
    slug: 'caneca',
    externalCode: 'CAN-325',
    artKey: 'caneca',
    capacity: '325 ml',
    basePrice: new Prisma.Decimal('35.9'),
    active: true,
    variants: [
      { id: 'v1', stock: 10, active: true },
      { id: 'v2', stock: 5, active: false },
      { id: 'v3', stock: 2, active: true },
    ],
  };

  it('soma o estoque das variantes ativas e as vendas pagas dos últimos 30 dias', async () => {
    const { service, product, orderItem } = montar();
    product.findMany.mockResolvedValue([caneca]);
    orderItem.groupBy.mockResolvedValue([
      {
        variantId: 'v1',
        productName: 'Caneca de porcelana',
        _sum: { quantity: 4 },
      },
      { variantId: 'v2', productName: 'Nome antigo', _sum: { quantity: 1 } },
    ]);

    const res = await service.painel(new Date('2026-12-01T12:00:00Z'));

    expect(res).toEqual([
      {
        id: 'p1',
        nome: 'Caneca de porcelana',
        sku: 'CAN-325',
        slug: 'caneca',
        artKey: 'caneca',
        capacidade: '325 ml',
        precoCentavos: 3590,
        ativo: true,
        estoque: 12,
        vendidos: 5,
      },
    ]);
    expect(orderItem.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['variantId', 'productName'],
        where: {
          order: {
            paymentStatus: 'PAGO',
            createdAt: { gte: new Date('2026-11-01T12:00:00Z') },
          },
        },
      }),
    );
  });

  it('casa pelo nome (com ou sem capacidade) os itens sem variante', async () => {
    const { service, product, orderItem } = montar();
    product.findMany.mockResolvedValue([caneca]);
    orderItem.groupBy.mockResolvedValue([
      {
        variantId: null,
        productName: 'Caneca de porcelana',
        _sum: { quantity: 2 },
      },
      {
        variantId: null,
        productName: 'caneca de  porcelana 325 ml',
        _sum: { quantity: 3 },
      },
      {
        variantId: null,
        productName: 'Produto que não existe',
        _sum: { quantity: 9 },
      },
    ]);

    const [linha] = await service.painel(new Date('2026-12-01T12:00:00Z'));

    expect(linha.vendidos).toBe(5);
  });
});
