import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { DashboardService } from './dashboard.service.js';

const AGORA = new Date('2026-11-20T17:00:00.000Z'); // 14h em Brasília

function setup() {
  const prisma = {
    payment: { findMany: vi.fn() },
    order: { groupBy: vi.fn(), count: vi.fn(), findMany: vi.fn() },
    productVariant: { findMany: vi.fn(), count: vi.fn() },
    orderItem: { groupBy: vi.fn() },
  };
  prisma.payment.findMany.mockResolvedValue([]);
  prisma.order.groupBy.mockResolvedValue([]);
  prisma.order.count.mockResolvedValue(0);
  prisma.order.findMany.mockResolvedValue([]);
  prisma.productVariant.findMany.mockResolvedValue([]);
  prisma.orderItem.groupBy.mockResolvedValue([]);
  const storage = {
    gerarUrlPreview: vi.fn(async (chave: string) => ({
      url: `https://r2.test/${chave}?assinatura=1`,
      expiraEm: new Date('2026-11-20T17:05:00.000Z'),
      validaPorSegundos: 300,
    })),
  };
  const settings = {
    obter: vi.fn(async () => ({ lowStockThreshold: 5 })),
  };
  const service = new DashboardService(
    prisma as unknown as PrismaService,
    storage as unknown as StorageService,
    settings as unknown as SettingsService,
  );
  return { service, prisma, storage, settings };
}

/** Pedido pago como o Prisma devolve, com um preview quando há chave. */
function pedidoComArte(id: string, chave?: string) {
  return {
    id,
    number: 1058,
    status: 'RECEBIDO',
    deliveryType: 'RETIRADA',
    createdAt: new Date('2026-11-19T12:00:00Z'),
    customer: { name: 'Mariana Souza' },
    shippingZone: null,
    items: [
      {
        productName: 'Caneca',
        quantity: 1,
        customization: {
          files: chave ? [{ id: `arte-${id}`, storagePath: chave }] : [],
        },
      },
    ],
  };
}

describe('DashboardService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('vendasRecentes', () => {
    it('lê só pagamentos PAGO dos últimos 7 dias e monta o aviso', async () => {
      ctx.prisma.payment.findMany.mockResolvedValue([
        {
          orderId: 'o1',
          amount: '150.50',
          paidAt: new Date('2026-11-20T15:00:00Z'),
          order: { number: 1058, customer: { name: 'Mariana Souza' } },
        },
      ]);

      const r = await ctx.service.vendasRecentes(AGORA);

      expect(ctx.prisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: 'PAGO',
            paidAt: { gte: new Date('2026-11-13T17:00:00.000Z') },
          },
          distinct: ['orderId'],
        }),
      );
      expect(r).toEqual([
        {
          id: 'o1',
          numero: expect.stringContaining('1058'),
          cliente: 'Mariana Souza',
          valorCentavos: 15050,
          pagoEm: '2026-11-20T15:00:00.000Z',
        },
      ]);
    });
  });

  describe('visaoGeral', () => {
    it('sem dados devolve a estrutura completa e zerada, sem alertas', async () => {
      const r = await ctx.service.visaoGeral('mes', AGORA);

      expect(r.indicadores.map((i) => i.id)).toEqual([
        'faturamento',
        'pedidos',
        'ticket',
        'aberto',
      ]);
      expect(r.indicadores.every((i) => i.valor === 0)).toBe(true);
      expect(r.status).toHaveLength(4);
      expect(r.fila).toEqual([]);
      expect(r.alertas).toEqual([]);
      expect(r.maisVendidos).toEqual([]);
      expect(ctx.prisma.orderItem.groupBy).not.toHaveBeenCalled();
      expect(r.vendas.pontos).toHaveLength(20);
    });

    it('só lê pagamentos PAGO e converte Decimal em centavos', async () => {
      ctx.prisma.payment.findMany.mockResolvedValue([
        {
          orderId: 'o1',
          amount: '150.50',
          paidAt: new Date('2026-11-20T15:00:00Z'),
        },
      ]);

      const r = await ctx.service.visaoGeral('hoje', AGORA);

      expect(ctx.prisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'PAGO' }),
        }),
      );
      const faturamento = r.indicadores.find((i) => i.id === 'faturamento');
      expect(faturamento?.valor).toBe(15050);
    });

    it('ordena os mais vendidos por unidades e limita a 5', async () => {
      const pago = { amount: '10', paidAt: new Date('2026-11-20T15:00:00Z') };
      ctx.prisma.payment.findMany.mockResolvedValue([
        { orderId: 'o1', ...pago },
        { orderId: 'o1', ...pago },
      ]);
      const linha = (productName: string, quantity: number, totalPrice: string) => ({
        productName,
        _sum: { quantity, totalPrice },
      });
      ctx.prisma.orderItem.groupBy.mockResolvedValue([
        linha('A', 1, '10.00'),
        linha('B', 9, '90.00'),
        linha('C', 3, '30.00'),
        linha('D', 3, '45.50'),
        linha('E', 2, '20.00'),
        linha('F', 4, '40.00'),
      ]);

      const r = await ctx.service.visaoGeral('mes', AGORA);

      expect(ctx.prisma.orderItem.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({ where: { orderId: { in: ['o1'] } } }),
      );
      expect(r.maisVendidos.map((p) => p.nome)).toEqual(['B', 'F', 'D', 'C', 'E']);
      expect(r.maisVendidos[2]).toEqual({
        nome: 'D',
        quantidade: 3,
        valorCentavos: 4550,
      });
    });

    it('monta fila e alertas a partir do banco', async () => {
      ctx.prisma.order.findMany.mockResolvedValue([
        {
          id: 'o-1058',
          number: 1058,
          status: 'EM_PRODUCAO',
          deliveryType: 'ENTREGA',
          createdAt: new Date('2026-11-18T12:00:00Z'),
          customer: { name: 'Mariana Souza' },
          shippingZone: { estimatedDays: 3 },
          items: [
            {
              productName: 'Caneca',
              quantity: 10,
              customization: {
                files: [{ id: 'arte-9', storagePath: 'artes/o-1058/a.png' }],
              },
            },
            { productName: 'Xícara', quantity: 2 },
          ],
        },
        {
          id: 'o-1059',
          number: 1059,
          status: 'RECEBIDO',
          deliveryType: 'RETIRADA',
          createdAt: new Date('2026-11-19T12:00:00Z'),
          customer: { name: 'Luiza Martins' },
          shippingZone: null,
          items: [{ productName: 'Kit', quantity: 1 }],
        },
      ]);
      ctx.prisma.productVariant.findMany.mockResolvedValue([
        { size: null, color: { name: 'Preta' }, product: { name: 'Xícara 180 ml' } },
        { size: null, color: null, product: { name: 'Caneca mágica' } },
      ]);

      const r = await ctx.service.visaoGeral('mes', AGORA);

      expect(r.fila[0]).toEqual({
        id: 'o-1058',
        numero: '#LAY-1058',
        cliente: 'Mariana Souza',
        produto: 'Caneca + 1',
        quantidade: 12,
        primeiroItem: { productName: 'Caneca', variantName: null },
        entrega: 'ENTREGA',
        status: 'EM_PRODUCAO',
        prazo: '2026-11-21',
        criadoEm: expect.any(String),
        previewId: 'arte-9',
        previewUrl: 'https://r2.test/artes/o-1058/a.png?assinatura=1',
        previewExpiraEm: '2026-11-20T17:05:00.000Z',
        previewValidaPorSegundos: 300,
      });
      expect(r.fila[1].prazo).toBeNull();
      expect(r.alertas.map((a) => a.id)).toEqual(['estoque']);
      expect(r.alertas[0]).toMatchObject({
        quantidade: 2,
        apoio: 'Xícara 180 ml · Preta e Caneca mágica',
      });
    });

  });

  describe('filaProducao', () => {
    it('lê só pedidos pagos em aberto, mais antigo primeiro, sem limite', async () => {
      ctx.prisma.order.findMany.mockResolvedValue([
        {
          id: 'o-1061',
          number: 1061,
          status: 'RECEBIDO',
          deliveryType: 'RETIRADA',
          createdAt: new Date('2026-11-19T12:00:00Z'),
          customer: { name: 'Escola Pequeno Saber' },
          shippingZone: null,
          items: [{ productName: 'Copo long drink', quantity: 40 }],
        },
      ]);

      const fila = await ctx.service.filaProducao();

      const args = ctx.prisma.order.findMany.mock.calls[0][0];
      expect(args.where).toEqual({
        paymentStatus: 'PAGO',
        status: { not: 'ENTREGUE' },
      });
      expect(args.orderBy).toEqual({ createdAt: 'asc' });
      expect(args).not.toHaveProperty('take');
      expect(fila).toEqual([
        {
          id: 'o-1061',
          numero: '#LAY-1061',
          cliente: 'Escola Pequeno Saber',
          produto: 'Copo long drink',
          quantidade: 40,
          primeiroItem: { productName: 'Copo long drink', variantName: null },
          entrega: 'RETIRADA',
          status: 'RECEBIDO',
          prazo: null,
          criadoEm: '2026-11-19T12:00:00.000Z',
          previewId: null,
          previewUrl: null,
          previewExpiraEm: null,
          previewValidaPorSegundos: null,
        },
      ]);
      expect(ctx.storage.gerarUrlPreview).not.toHaveBeenCalled();
    });

    it('a Visão geral também recebe a fila inteira (a tela rola)', async () => {
      await ctx.service.visaoGeral('mes', AGORA);

      expect(ctx.prisma.order.findMany).toHaveBeenCalledWith(
        expect.not.objectContaining({ take: expect.anything() }),
      );
    });
  });

  describe('miniaturas da fila', () => {
    const comArte = () => pedidoComArte('o1', 'artes/o1/a.png');

    it('assina na mesma consulta, sem expor a chave do R2', async () => {
      ctx.prisma.order.findMany.mockResolvedValue([
        comArte(),
        pedidoComArte('o2'),
      ]);

      const fila = await ctx.service.filaProducao();

      expect(ctx.prisma.order.findMany).toHaveBeenCalledTimes(1);
      const args = ctx.prisma.order.findMany.mock.calls[0][0];
      expect(
        args.select.items.select.customization.select.files.select,
      ).toEqual({ id: true, storagePath: true });
      expect(ctx.storage.gerarUrlPreview.mock.calls).toEqual([
        ['artes/o1/a.png'],
      ]);
      expect(fila[0]).toMatchObject({
        previewId: 'arte-o1',
        previewUrl: 'https://r2.test/artes/o1/a.png?assinatura=1',
        previewExpiraEm: '2026-11-20T17:05:00.000Z',
        previewValidaPorSegundos: 300,
      });
      expect(fila[1]).toMatchObject({
        previewId: null,
        previewUrl: null,
        previewExpiraEm: null,
        previewValidaPorSegundos: null,
      });
      expect(JSON.stringify(fila)).not.toMatch(/storagePath|chavePreview/);
    });

    it('se o storage falhar, o painel responde com os campos nulos', async () => {
      ctx.prisma.order.findMany.mockResolvedValue([
        comArte(),
        pedidoComArte('o2', 'artes/o2/b.png'),
      ]);
      ctx.storage.gerarUrlPreview.mockRejectedValueOnce(
        new Error('sem credenciais'),
      );

      const r = await ctx.service.visaoGeral('mes', AGORA);

      expect(r.fila[0]).toMatchObject({
        previewId: 'arte-o1',
        previewUrl: null,
        previewExpiraEm: null,
        previewValidaPorSegundos: null,
      });
      expect(r.fila[1].previewUrl).toContain('artes/o2/b.png');
    });

    it('no lote, só a Visão geral recebe URLs', async () => {
      ctx.prisma.order.findMany.mockResolvedValue([comArte()]);

      const r = await ctx.service.lote(
        ['visao-geral', 'fila-producao'],
        'mes',
        AGORA,
      );

      expect(ctx.storage.gerarUrlPreview).toHaveBeenCalledTimes(1);
      expect(r.visaoGeral?.fila[0].previewUrl).toContain('artes/o1/a.png');
      expect(r.filaProducao?.[0]).toMatchObject({
        previewId: 'arte-o1',
        previewUrl: null,
        previewExpiraEm: null,
        previewValidaPorSegundos: null,
      });
      expect(JSON.stringify(r)).not.toMatch(/storagePath|chavePreview/);
    });

    it('o polling da fila não assina nada', async () => {
      ctx.prisma.order.findMany.mockResolvedValue([comArte()]);

      await ctx.service.lote(
        ['fila-producao', 'vendas-recentes'],
        'mes',
        AGORA,
      );

      expect(ctx.storage.gerarUrlPreview).not.toHaveBeenCalled();
    });
  });

  describe('lote', () => {
    it('devolve só as partes pedidas e não consulta o resto', async () => {
      ctx.prisma.productVariant.count.mockResolvedValue(0);

      const r = await ctx.service.lote(
        ['vendas-recentes', 'contadores-menu'],
        'mes',
        AGORA,
      );

      expect(r.vendasRecentes).toEqual([]);
      expect(r.contadoresMenu).toEqual({ producao: 0, estoque: 0 });
      expect(r.visaoGeral).toBeUndefined();
      expect(r.filaProducao).toBeUndefined();
      expect(ctx.prisma.order.findMany).not.toHaveBeenCalled();
    });

    it('consulta a fila uma vez para a Visão geral e a Fila de produção', async () => {
      const r = await ctx.service.lote(
        ['visao-geral', 'fila-producao', 'fila-producao'],
        'mes',
        AGORA,
      );

      expect(ctx.prisma.order.findMany).toHaveBeenCalledTimes(1);
      expect(r.visaoGeral?.fila).toEqual(r.filaProducao);
    });
  });

  describe('contadoresMenu', () => {
    it('conta produção e estoque baixo', async () => {
      ctx.prisma.order.count.mockResolvedValue(12);
      ctx.prisma.productVariant.count.mockResolvedValue(2);

      await expect(ctx.service.contadoresMenu()).resolves.toEqual({
        producao: 12,
        estoque: 2,
      });
      expect(ctx.prisma.order.count).toHaveBeenCalledWith({
        where: { paymentStatus: 'PAGO', status: 'EM_PRODUCAO' },
      });
      // Produto sob demanda não entra na contagem de estoque baixo.
      expect(ctx.prisma.productVariant.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          product: { active: true, onDemand: false },
        }),
      });
    });
  });
});
