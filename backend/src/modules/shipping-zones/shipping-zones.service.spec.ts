import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { ShippingZonesService } from './shipping-zones.service.js';

function setup() {
  const shippingZone = modelMock();
  const shippingNeighborhood = {
    ...modelMock(),
    updateMany: vi.fn(),
  };
  const order = {
    aggregate: vi.fn(),
    count: vi.fn(),
    groupBy: vi.fn(),
  };
  const prisma = {
    shippingZone,
    shippingNeighborhood,
    order,
    $transaction: vi.fn(),
  };
  // As transações do service usam o próprio cliente como `tx`.
  prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
    cb(prisma),
  );
  const service = new ShippingZonesService(prisma as unknown as PrismaService);
  return { service, prisma, shippingZone, shippingNeighborhood, order };
}

const grupo = (over: Record<string, unknown> = {}) => ({
  id: 'z6',
  name: 'Camboinha ao Poço',
  fee: new Prisma.Decimal('6'),
  estimatedDays: 1,
  aConfirmar: false,
  active: true,
  ...over,
});

const bairro = (over: Record<string, unknown> = {}) => ({
  id: 'b1',
  zoneId: 'z6',
  city: 'Cabedelo',
  name: 'Camboinha',
  nameKey: 'camboinha',
  active: true,
  zone: grupo(),
  ...over,
});

describe('ShippingZonesService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('areaEntrega', () => {
    it('lista só bairros ativos de grupos ativos, com valor e prazo do grupo', async () => {
      ctx.shippingNeighborhood.findMany.mockResolvedValue([
        bairro({ zone: grupo({ aConfirmar: true }) }),
      ]);
      const res = await ctx.service.areaEntrega();
      expect(ctx.shippingNeighborhood.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { active: true, zone: { active: true } },
        }),
      );
      expect(res).toEqual([
        {
          cidade: 'Cabedelo',
          bairro: 'Camboinha',
          valor: '6.00',
          aConfirmar: true,
          prazoDias: 1,
        },
      ]);
    });
  });

  describe('freteDe', () => {
    it('devolve o valor e o grupo do bairro', async () => {
      ctx.shippingNeighborhood.findFirst.mockResolvedValue(bairro());
      await expect(
        ctx.service.freteDe('Cabedelo', 'Camboinha'),
      ).resolves.toEqual({ valor: '6.00', zoneId: 'z6', prazoDias: 1 });
    });

    it('ignora acento, caixa e espaços na cidade e no bairro', async () => {
      ctx.shippingNeighborhood.findFirst.mockResolvedValue(
        bairro({ city: 'João Pessoa', nameKey: 'manaira' }),
      );
      await ctx.service.freteDe(' joao  PESSOA ', 'MANAÍRA');
      expect(ctx.shippingNeighborhood.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            city: 'João Pessoa',
            nameKey: 'manaira',
            active: true,
            zone: { active: true },
          },
        }),
      );
    });

    it('recusa cidade fora da área sem consultar o banco', async () => {
      await expect(
        ctx.service.freteDe('Santa Rita', 'Centro'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(ctx.shippingNeighborhood.findFirst).not.toHaveBeenCalled();
    });

    it('recusa bairro que não existe, está desativado ou cujo grupo está desativado', async () => {
      ctx.shippingNeighborhood.findFirst.mockResolvedValue(null);
      await expect(
        ctx.service.freteDe('Cabedelo', 'Lugar Nenhum'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('removerGrupo', () => {
    const comContagem = (neighborhoods: number, orders: number) =>
      grupo({ _count: { neighborhoods, orders } });

    it('apaga grupo vazio e sem pedidos', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(comContagem(0, 0));
      await expect(ctx.service.removerGrupo('z6')).resolves.toEqual({
        id: 'z6',
      });
      expect(ctx.shippingZone.delete).toHaveBeenCalledWith({
        where: { id: 'z6' },
      });
    });

    it('não apaga grupo que ainda tem bairros', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(comContagem(4, 0));
      await expect(ctx.service.removerGrupo('z6')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(ctx.shippingZone.delete).not.toHaveBeenCalled();
    });

    it('não apaga grupo com pedidos (o frete do pedido antigo não pode sumir)', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(comContagem(0, 2));
      await expect(ctx.service.removerGrupo('z6')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('404 se o grupo não existe', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(null);
      await expect(ctx.service.removerGrupo('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('moverBairros', () => {
    it('move para um grupo que já existe', async () => {
      ctx.shippingNeighborhood.count.mockResolvedValue(2);
      ctx.shippingZone.findUnique.mockResolvedValue(grupo());
      ctx.shippingNeighborhood.updateMany.mockResolvedValue({ count: 2 });
      await expect(
        ctx.service.moverBairros({ ids: ['b1', 'b2', 'b1'], zoneId: 'z6' }),
      ).resolves.toEqual({ movidos: 2, zoneId: 'z6' });
      expect(ctx.shippingNeighborhood.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['b1', 'b2'] } },
        data: { zoneId: 'z6' },
      });
    });

    it('cria o grupo novo na mesma transação e move para ele', async () => {
      ctx.shippingNeighborhood.count.mockResolvedValue(1);
      ctx.shippingZone.create.mockResolvedValue(grupo({ id: 'novo' }));
      ctx.shippingNeighborhood.updateMany.mockResolvedValue({ count: 1 });
      const res = await ctx.service.moverBairros({
        ids: ['b1'],
        newZone: { name: 'Moto', fee: '7.00' },
      });
      expect(res.zoneId).toBe('novo');
      expect(ctx.shippingZone.create.mock.calls[0][0].data).toMatchObject({
        name: 'Moto',
        fee: '7.00',
        estimatedDays: null,
      });
    });

    it('404 e nada movido se algum bairro não existe mais', async () => {
      ctx.shippingNeighborhood.count.mockResolvedValue(1);
      await expect(
        ctx.service.moverBairros({ ids: ['b1', 'b2'], zoneId: 'z6' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(ctx.shippingNeighborhood.updateMany).not.toHaveBeenCalled();
    });

    it('404 se o grupo de destino não existe', async () => {
      ctx.shippingNeighborhood.count.mockResolvedValue(1);
      ctx.shippingZone.findUnique.mockResolvedValue(null);
      await expect(
        ctx.service.moverBairros({ ids: ['b1'], zoneId: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('criarBairro', () => {
    const dto = {
      city: 'Cabedelo' as const,
      name: '  Praia  do Poço ',
      zoneId: 'z6',
    };

    it('cadastra o bairro com a chave normalizada', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(grupo());
      ctx.shippingNeighborhood.create.mockResolvedValue({ id: 'n1' });
      await ctx.service.criarBairro(dto);
      expect(ctx.shippingNeighborhood.create).toHaveBeenCalledWith({
        data: {
          city: 'Cabedelo',
          name: '  Praia  do Poço ',
          nameKey: 'praia do poco',
          zoneId: 'z6',
        },
      });
    });

    it('404 se o grupo não existe', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(null);
      await expect(ctx.service.criarBairro(dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(ctx.shippingNeighborhood.create).not.toHaveBeenCalled();
    });

    it('409 se o bairro já existe na cidade (P2002)', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(grupo());
      ctx.shippingNeighborhood.create.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.criarBairro(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('definirSituacaoBairros', () => {
    it('liga ou desliga os bairros de uma vez', async () => {
      ctx.shippingNeighborhood.count.mockResolvedValue(2);
      ctx.shippingNeighborhood.updateMany.mockResolvedValue({ count: 2 });
      await expect(
        ctx.service.definirSituacaoBairros({
          ids: ['b1', 'b2'],
          active: false,
        }),
      ).resolves.toEqual({ alterados: 2 });
      expect(ctx.shippingNeighborhood.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['b1', 'b2'] } },
        data: { active: false },
      });
    });

    it('não altera nada se algum bairro não existe mais', async () => {
      ctx.shippingNeighborhood.count.mockResolvedValue(1);
      await expect(
        ctx.service.definirSituacaoBairros({ ids: ['b1', 'b2'], active: true }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(ctx.shippingNeighborhood.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('atualizarGrupo / atualizarBairro', () => {
    it('404 quando o registro não existe (P2025)', async () => {
      ctx.shippingZone.update.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.atualizarGrupo('x', { fee: '5.00' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      ctx.shippingNeighborhood.update.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.atualizarBairro('x', { active: false }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('painel', () => {
    it('monta grupos, bairros com pedidos do mês e o resumo', async () => {
      ctx.shippingZone.findMany.mockResolvedValue([
        grupo(),
        grupo({
          id: 'zjp',
          name: 'João Pessoa',
          fee: new Prisma.Decimal('10'),
          aConfirmar: true,
        }),
      ]);
      ctx.shippingNeighborhood.findMany.mockResolvedValue([
        bairro(),
        bairro({
          id: 'b2',
          zoneId: 'zjp',
          city: 'João Pessoa',
          name: 'Manaíra',
          nameKey: 'manaira',
          zone: grupo({
            id: 'zjp',
            name: 'João Pessoa',
            fee: new Prisma.Decimal('10'),
            aConfirmar: true,
          }),
        }),
        bairro({ id: 'b3', name: 'Poço', nameKey: 'poco', active: false }),
      ]);
      ctx.order.aggregate.mockResolvedValue({
        _count: { _all: 3 },
        _sum: { shippingFee: new Prisma.Decimal('22') },
      });
      ctx.order.count.mockResolvedValue(5);
      ctx.order.groupBy.mockResolvedValue([
        {
          addressCity: 'cabedelo',
          addressNeighborhood: 'CAMBOINHA',
          _count: { _all: 3 },
        },
      ]);

      const res = await ctx.service.painel();

      expect(res.resumo).toEqual({
        dias: 30,
        bairrosAtendidos: 2,
        bairrosAConfirmar: 1,
        grupos: 2,
        entregas: 3,
        retiradas: 5,
        freteArrecadado: '22.00',
      });
      expect(res.grupos[0]).toMatchObject({
        id: 'z6',
        valor: '6.00',
        bairros: 2,
        cidades: ['Cabedelo'],
      });
      expect(res.bairros.find((b) => b.id === 'b1')?.pedidos).toBe(3);
      expect(res.bairros.find((b) => b.id === 'b2')?.pedidos).toBe(0);
      expect(res.bairros.find((b) => b.id === 'b3')?.ativo).toBe(false);
    });

    it('sem pedidos no período o frete arrecadado é zero', async () => {
      ctx.shippingZone.findMany.mockResolvedValue([]);
      ctx.shippingNeighborhood.findMany.mockResolvedValue([]);
      ctx.order.aggregate.mockResolvedValue({
        _count: { _all: 0 },
        _sum: { shippingFee: null },
      });
      ctx.order.count.mockResolvedValue(0);
      ctx.order.groupBy.mockResolvedValue([]);
      const res = await ctx.service.painel();
      expect(res.resumo.freteArrecadado).toBe('0.00');
    });
  });
});
