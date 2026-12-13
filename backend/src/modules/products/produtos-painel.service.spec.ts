import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock } from '../../common/testing/prisma-mock.js';
import {
  ESTOQUE_INICIAL,
  PRODUTOS as CATALOGO_FIXO,
  templateDe,
} from '../../catalogo-fixo/catalogo.js';
import { ProdutosPainelService } from './produtos-painel.service.js';

function montar() {
  const product = modelMock();
  const category = modelMock();
  const color = modelMock();
  const productVariant = modelMock();
  const designTemplate = modelMock();
  const orderItem = { groupBy: vi.fn().mockResolvedValue([]) };
  const prisma = {
    product,
    category,
    color,
    productVariant,
    designTemplate,
    orderItem,
    // A transação roda com o próprio mock no lugar do cliente transacional.
    $transaction: vi.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const service = new ProdutosPainelService(prisma as unknown as PrismaService);
  return { service, prisma };
}

const canecaDoBanco = {
  id: 'p1',
  name: 'Caneca de porcelana',
  slug: 'caneca',
  externalCode: 'CAN-325',
  artKey: 'caneca',
  capacity: '325 ml',
  description: 'Clássica',
  highlight: null,
  variantLabel: null,
  basePrice: new Prisma.Decimal('35.9'),
  active: true,
  isCustomizable: true,
  onDemand: false,
  category: { slug: 'canecas', name: 'Canecas' },
  variants: [
    {
      id: 'v1',
      stock: 10,
      active: true,
      size: null,
      color: { slug: 'branco', name: 'Branco', hex: '#FFFFFF' },
    },
    {
      id: 'v2',
      stock: 5,
      active: false,
      size: null,
      color: { slug: 'preto', name: 'Preto', hex: '#2E2E2E' },
    },
    { id: 'v3', stock: 2, active: true, size: null, color: null },
  ],
  designTemplates: [
    { printWidthMm: 210, printHeightMm: 97, areaMode: 'VOLTA' },
  ],
  _count: { images: 0 },
};

/** Todos os personalizáveis do catálogo fixo já no banco (casados pelo SKU). */
const todoCatalogoNoBanco = CATALOGO_FIXO.filter((p) => p.isCustomizable).map(
  (p) => ({
    ...canecaDoBanco,
    id: `id-${p.sku}`,
    name: p.name,
    slug: p.slug,
    externalCode: p.sku,
    variants: [],
  }),
);

describe('ProdutosPainelService.listar', () => {
  it('soma o estoque das variantes ativas e as vendas pagas dos últimos 30 dias', async () => {
    const { service, prisma } = montar();
    prisma.product.findMany.mockResolvedValue([canecaDoBanco]);
    prisma.category.findMany.mockResolvedValue([
      { slug: 'canecas', name: 'Canecas' },
    ]);
    prisma.orderItem.groupBy.mockResolvedValue([
      {
        variantId: 'v1',
        productName: 'Caneca de porcelana',
        _sum: { quantity: 4 },
      },
      { variantId: 'v2', productName: 'Nome antigo', _sum: { quantity: 1 } },
    ]);

    const res = await service.listar(new Date('2026-12-01T12:00:00Z'));
    const linha = res.produtos.find((p) => p.id === 'p1')!;

    expect(linha).toMatchObject({
      noBanco: true,
      sku: 'CAN-325',
      precoCentavos: 3590,
      estoque: 12,
      sobDemanda: false,
      vendidos: 5,
      temMolde: true,
      categoria: { slug: 'canecas', nome: 'Canecas' },
      impressao: { larguraMm: 210, alturaMm: 97, modo: 'VOLTA' },
    });
    expect(linha.variantes).toEqual([
      {
        id: 'v1',
        cor: { slug: 'branco', nome: 'Branco', hex: '#FFFFFF' },
        opcao: null,
        estoque: 10,
        ativa: true,
      },
      {
        id: 'v2',
        cor: { slug: 'preto', nome: 'Preto', hex: '#2E2E2E' },
        opcao: null,
        estoque: 5,
        ativa: false,
      },
      { id: 'v3', cor: null, opcao: null, estoque: 2, ativa: true },
    ]);
    expect(res.categorias).toEqual([{ slug: 'canecas', nome: 'Canecas' }]);
    expect(prisma.orderItem.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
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
    const { service, prisma } = montar();
    prisma.product.findMany.mockResolvedValue([canecaDoBanco]);
    prisma.category.findMany.mockResolvedValue([]);
    prisma.orderItem.groupBy.mockResolvedValue([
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

    const res = await service.listar();

    expect(res.produtos.find((p) => p.id === 'p1')!.vendidos).toBe(5);
  });

  it('acrescenta só os personalizáveis do catálogo fixo que faltam no banco', async () => {
    const { service, prisma } = montar();
    const [faltando, ...resto] = todoCatalogoNoBanco;
    prisma.product.findMany.mockResolvedValue(resto);
    prisma.category.findMany.mockResolvedValue([]);

    const res = await service.listar();
    const soNoCatalogo = res.produtos.filter((p) => !p.noBanco);

    expect(soNoCatalogo).toHaveLength(1);
    expect(soNoCatalogo[0]).toMatchObject({
      id: null,
      sku: faltando.externalCode,
      vendidos: 0,
    });
    expect(
      soNoCatalogo[0].variantes.every(
        (v) => v.id === null && v.estoque === ESTOQUE_INICIAL,
      ),
    ).toBe(true);
    // Os prontos do catálogo fixo (capinhas, carregadores...) nunca entram.
    expect(res.produtos.some((p) => p.sku === 'CAP-SIL')).toBe(false);
  });
});

describe('ProdutosPainelService.criar', () => {
  const base = CATALOGO_FIXO.find((p) => p.isCustomizable)!;
  const dto = {
    sku: base.sku,
    nome: 'Nome editado',
    precoCentavos: 4250,
    capacidade: '350 ml',
    descricao: null,
    categoria: 'canecas',
    destaque: 'NOVO' as const,
    variantes: [{ cor: base.cores[0], opcao: null, estoque: 7 }],
  };

  it('cria produto, variantes e molde do catálogo fixo com os dados do formulário', async () => {
    const { service, prisma } = montar();
    prisma.product.findFirst.mockResolvedValue(null);
    prisma.category.findUnique.mockResolvedValue({ id: 'cat1' });
    prisma.color.findMany.mockResolvedValue(
      base.cores.map((slug) => ({ id: `cor-${slug}`, slug })),
    );
    prisma.product.create.mockResolvedValue({ id: 'novo' });

    const res = await service.criar(dto);

    expect(res).toEqual({ id: 'novo' });
    const { data } = prisma.product.create.mock.calls[0][0];
    expect(data).toMatchObject({
      slug: base.slug,
      externalCode: base.sku,
      artKey: base.artKey,
      name: 'Nome editado',
      capacity: '350 ml',
      highlight: 'NOVO',
      categoryId: 'cat1',
    });
    expect(data.basePrice.toString()).toBe('42.5');
    const variantes = data.variants.create;
    expect(variantes[0]).toMatchObject({
      colorId: `cor-${base.cores[0]}`,
      stock: 7,
    });
    expect(
      variantes
        .slice(1)
        .every((v: { stock: number }) => v.stock === ESTOQUE_INICIAL),
    ).toBe(true);
    if (templateDe(base)) {
      expect(prisma.designTemplate.create).toHaveBeenCalledWith({
        data: { productId: 'novo', ...templateDe(base) },
      });
    }
  });

  it('grava sobDemanda como onDemand ao criar (padrão false)', async () => {
    const { service, prisma } = montar();
    prisma.product.findFirst.mockResolvedValue(null);
    prisma.category.findUnique.mockResolvedValue({ id: 'cat1' });
    prisma.color.findMany.mockResolvedValue(
      base.cores.map((slug) => ({ id: `cor-${slug}`, slug })),
    );
    prisma.product.create.mockResolvedValue({ id: 'novo' });

    await service.criar({ ...dto, sobDemanda: true });
    expect(prisma.product.create.mock.calls[0][0].data.onDemand).toBe(true);

    await service.criar(dto);
    expect(prisma.product.create.mock.calls[1][0].data.onDemand).toBe(false);
  });

  it('recusa SKU fora do catálogo fixo', async () => {
    const { service } = montar();
    await expect(
      service.criar({ ...dto, sku: 'NAO-EXISTE' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('recusa produto que já está no banco', async () => {
    const { service, prisma } = montar();
    prisma.product.findFirst.mockResolvedValue({ id: 'ja' });
    await expect(service.criar(dto)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('recusa categoria inexistente', async () => {
    const { service, prisma } = montar();
    prisma.product.findFirst.mockResolvedValue(null);
    prisma.category.findUnique.mockResolvedValue(null);
    await expect(service.criar(dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

describe('ProdutosPainelService.atualizar', () => {
  const dto = {
    nome: 'Caneca nova',
    precoCentavos: 3990,
    capacidade: null,
    descricao: 'Texto',
    categoria: 'canecas',
    destaque: null,
    variantes: [{ id: 'v1', estoque: 30 }],
  };

  it('atualiza o produto e o estoque das variantes dele', async () => {
    const { service, prisma } = montar();
    prisma.product.findUnique.mockResolvedValue({ id: 'p1' });
    prisma.category.findUnique.mockResolvedValue({ id: 'cat1' });
    prisma.productVariant.updateMany.mockResolvedValue({ count: 1 });

    await service.atualizar('p1', dto);

    const { data } = prisma.product.update.mock.calls[0][0];
    expect(data).toMatchObject({
      name: 'Caneca nova',
      capacity: null,
      description: 'Texto',
      categoryId: 'cat1',
    });
    expect(data.basePrice.toString()).toBe('39.9');
    expect(prisma.productVariant.updateMany).toHaveBeenCalledWith({
      where: { id: 'v1', productId: 'p1' },
      data: { stock: 30 },
    });
  });

  it('grava sobDemanda como onDemand; sem o campo, não muda', async () => {
    const { service, prisma } = montar();
    prisma.product.findUnique.mockResolvedValue({ id: 'p1' });
    prisma.category.findUnique.mockResolvedValue({ id: 'cat1' });
    prisma.productVariant.updateMany.mockResolvedValue({ count: 1 });

    await service.atualizar('p1', { ...dto, sobDemanda: true });
    expect(prisma.product.update.mock.calls[0][0].data.onDemand).toBe(true);

    await service.atualizar('p1', dto);
    expect(prisma.product.update.mock.calls[1][0].data).not.toHaveProperty(
      'onDemand',
    );
  });

  it('recusa variante de outro produto', async () => {
    const { service, prisma } = montar();
    prisma.product.findUnique.mockResolvedValue({ id: 'p1' });
    prisma.category.findUnique.mockResolvedValue({ id: 'cat1' });
    prisma.productVariant.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.atualizar('p1', dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('recusa produto inexistente', async () => {
    const { service, prisma } = montar();
    prisma.product.findUnique.mockResolvedValue(null);
    await expect(service.atualizar('x', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
