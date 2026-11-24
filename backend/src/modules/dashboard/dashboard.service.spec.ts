import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { DashboardService } from './dashboard.service.js';

const AGORA = new Date('2026-11-20T17:00:00.000Z'); // 14h em Brasília

function setup() {
  const prisma = {
    payment: { findMany: vi.fn() },
    order: { groupBy: vi.fn(), count: vi.fn(), findMany: vi.fn() },
    productVariant: { findMany: vi.fn(), count: vi.fn() },
    importJob: { findFirst: vi.fn() },
  };
  prisma.payment.findMany.mockResolvedValue([]);
  prisma.order.groupBy.mockResolvedValue([]);
  prisma.order.count.mockResolvedValue(0);
  prisma.order.findMany.mockResolvedValue([]);
  prisma.productVariant.findMany.mockResolvedValue([]);
  prisma.importJob.findFirst.mockResolvedValue(null);
  const service = new DashboardService(prisma as unknown as PrismaService);
  return { service, prisma };
}

describe('DashboardService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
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
      expect(r.status).toHaveLength(5);
      expect(r.fila).toEqual([]);
      expect(r.alertas).toEqual([]);
      expect(r.vendas.pontos).toHaveLength(20);
    });

    it('só lê pagamentos PAGO e converte Decimal em centavos', async () => {
      ctx.prisma.payment.findMany.mockImplementation(
        async (args: { where: { status?: string; method?: string } }) =>
          args.where.method === 'PIX'
            ? []
            : [
                {
                  orderId: 'o1',
                  amount: '150.50',
                  paidAt: new Date('2026-11-20T15:00:00Z'),
                },
              ],
      );

      const r = await ctx.service.visaoGeral('hoje', AGORA);

      expect(ctx.prisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'PAGO' }),
        }),
      );
      const faturamento = r.indicadores.find((i) => i.id === 'faturamento');
      expect(faturamento?.valor).toBe(15050);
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
              customization: { files: [{ id: 'arte-9' }] },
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
      ctx.prisma.importJob.findFirst.mockResolvedValue({
        errorRows: 3,
        createdAt: new Date('2026-11-18T15:00:00Z'),
      });

      const r = await ctx.service.visaoGeral('mes', AGORA);

      expect(r.fila[0]).toEqual({
        id: 'o-1058',
        numero: '#LAY-1058',
        cliente: 'Mariana Souza',
        produto: 'Caneca + 1',
        quantidade: 12,
        entrega: 'ENTREGA',
        status: 'EM_PRODUCAO',
        prazo: '2026-11-21',
        previewId: 'arte-9',
      });
      expect(r.fila[1].prazo).toBeNull();
      expect(r.alertas.map((a) => a.id)).toEqual(['estoque', 'planilha']);
      expect(r.alertas[0]).toMatchObject({
        quantidade: 2,
        apoio: 'Xícara 180 ml · Preta e Caneca mágica',
      });
      expect(r.alertas[1]).toMatchObject({
        quantidade: 3,
        apoio: 'Importação de 18/11',
      });
    });

    it('alerta de Pix mostra quantos e em quanto tempo o próximo expira', async () => {
      ctx.prisma.payment.findMany.mockImplementation(
        async (args: { where: { method?: string } }) =>
          args.where.method === 'PIX'
            ? [
                { pixExpiresAt: new Date(AGORA.getTime() + 25 * 60_000) },
                { pixExpiresAt: new Date(AGORA.getTime() + 50 * 60_000) },
              ]
            : [],
      );

      const r = await ctx.service.visaoGeral('mes', AGORA);

      expect(r.alertas[0]).toMatchObject({
        id: 'pix',
        quantidade: 2,
        apoio: 'O primeiro expira em 25 min',
      });
      expect(r.indicadores[1].apoio).toBe('2 Pix aguardando pagamento');
    });

  });

  describe('filaProducao', () => {
    it('lê só pedidos pagos em aberto, mais antigo primeiro, sem limite', async () => {
      ctx.prisma.order.findMany.mockResolvedValue([
        {
          id: 'o-1061',
          number: 1061,
          status: 'AGUARDANDO_APROVACAO',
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
          entrega: 'RETIRADA',
          status: 'AGUARDANDO_APROVACAO',
          prazo: null,
          previewId: null,
        },
      ]);
    });

    it('a Visão geral continua limitada a 6 pedidos', async () => {
      await ctx.service.visaoGeral('mes', AGORA);

      expect(ctx.prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 6 }),
      );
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
    });
  });
});
