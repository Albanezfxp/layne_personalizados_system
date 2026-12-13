import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { modelMock } from '../../common/testing/prisma-mock.js';
import type { PrismaService } from '../../database/prisma.service.js';
import { PrecificacaoService } from './precificacao.service.js';

function variante(id: string, cor: string, size: string | null, stock: number) {
  return { id, size, stock, color: { slug: cor, name: cor.toUpperCase() } };
}

function produto(over: Record<string, unknown> = {}) {
  return {
    slug: 'caneca',
    name: 'Caneca',
    capacity: '325 ml',
    basePrice: new Prisma.Decimal('25.90'),
    variants: [
      variante('v1', 'branca', null, 10),
      variante('v2', 'azul', 'P', 2),
    ],
    ...over,
  };
}

describe('PrecificacaoService', () => {
  let product: ReturnType<typeof modelMock>;
  let service: PrecificacaoService;
  beforeEach(() => {
    product = modelMock();
    service = new PrecificacaoService({ product } as unknown as PrismaService);
  });

  it('calcula unitário, linha e subtotal pelo banco', async () => {
    product.findMany.mockResolvedValue([produto()]);
    const res = await service.calcular([
      { produto: 'caneca', cor: 'branca', opcao: null, quantidade: 3 },
    ]);
    expect(res).toEqual({
      itens: [
        {
          variantId: 'v1',
          productName: 'Caneca 325 ml',
          variantName: 'BRANCA',
          unitPrice: '25.90',
          totalPrice: '77.70',
        },
      ],
      subtotal: '77.70',
    });
    expect(product.findMany).toHaveBeenCalledWith({
      where: { slug: { in: ['caneca'] }, active: true },
      include: {
        variants: { where: { active: true }, include: { color: true } },
      },
    });
  });

  it('soma vários itens e monta "cor / opção"', async () => {
    product.findMany.mockResolvedValue([
      produto(),
      produto({
        slug: 'xicara',
        name: 'Xícara',
        capacity: null,
        basePrice: new Prisma.Decimal('10.10'),
        variants: [variante('v3', 'rosa', null, 5)],
      }),
    ]);
    const res = await service.calcular([
      { produto: 'caneca', cor: 'azul', opcao: 'P', quantidade: 1 },
      { produto: 'xicara', cor: 'rosa', opcao: null, quantidade: 2 },
    ]);
    expect(res.itens[0].variantName).toBe('AZUL / P');
    expect(res.itens[1].productName).toBe('Xícara');
    expect(res.subtotal).toBe('46.10');
  });

  it('recusa produto inexistente ou inativo', async () => {
    product.findMany.mockResolvedValue([]);
    await expect(
      service.calcular([
        { produto: 'caneca', cor: 'branca', opcao: null, quantidade: 1 },
      ]),
    ).rejects.toThrow(BadRequestException);
  });

  it('recusa variante inexistente (cor ou opção sem correspondência)', async () => {
    product.findMany.mockResolvedValue([produto()]);
    await expect(
      service.calcular([
        { produto: 'caneca', cor: 'verde', opcao: null, quantidade: 1 },
      ]),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.calcular([
        { produto: 'caneca', cor: 'azul', opcao: 'G', quantidade: 1 },
      ]),
    ).rejects.toThrow('não está mais disponível');
  });

  it('recusa quantidade acima do estoque', async () => {
    product.findMany.mockResolvedValue([produto()]);
    const p = service.calcular([
      { produto: 'caneca', cor: 'azul', opcao: 'P', quantidade: 3 },
    ]);
    await expect(p).rejects.toThrow(ConflictException);
    await expect(p).rejects.toThrow('Só restam 2 unidades de Caneca 325 ml.');
  });

  it('produto sob demanda aceita qualquer quantidade, sem checar o estoque', async () => {
    product.findMany.mockResolvedValue([produto({ onDemand: true })]);
    const r = await service.calcular([
      { produto: 'caneca', cor: 'azul', opcao: 'P', quantidade: 500 },
    ]);
    expect(r.itens[0].totalPrice).toBe('12950.00');
  });

  it('sob demanda não impede a checagem de estoque dos demais produtos', async () => {
    product.findMany.mockResolvedValue([
      produto({ onDemand: true }),
      produto({ slug: 'copo', name: 'Copo', capacity: null }),
    ]);
    await expect(
      service.calcular([
        { produto: 'caneca', cor: 'azul', opcao: 'P', quantidade: 50 },
        { produto: 'copo', cor: 'azul', opcao: 'P', quantidade: 3 },
      ]),
    ).rejects.toThrow('Só restam 2 unidades de Copo.');
  });

  it('soma linhas que caem na mesma variante antes de comparar o estoque', async () => {
    product.findMany.mockResolvedValue([produto()]);
    await expect(
      service.calcular([
        { produto: 'caneca', cor: 'azul', opcao: 'P', quantidade: 1 },
        { produto: 'caneca', cor: 'azul', opcao: 'P', quantidade: 2 },
      ]),
    ).rejects.toThrow(ConflictException);
    expect(product.findMany).toHaveBeenCalledTimes(1);
  });
});
