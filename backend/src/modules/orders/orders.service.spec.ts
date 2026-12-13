import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import type { EmailDispatcherService } from '../emails/email-dispatcher.service.js';
import type { StorageService } from '../storage/storage.service.js';
import type { PainelEventosService } from '../painel-eventos/painel-eventos.service.js';
import { settingsMock } from '../settings/settings.test-helpers.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { ShippingZonesService } from '../shipping-zones/shipping-zones.service.js';
import { OrdersService } from './orders.service.js';

function setup() {
  const order = modelMock();
  const prisma = { order, $transaction: vi.fn() };
  const emails = { dispatch: vi.fn().mockResolvedValue(undefined) };
  const storage = {
    gerarUrlPreview: vi.fn().mockResolvedValue({ url: 'https://r2/arte' }),
  };
  const painel = { emitir: vi.fn() };
  const settings = settingsMock();
  // Banco do frete simulado: só Camboinha (R$ 6,00) é atendido.
  const shipping = {
    freteDe: vi.fn().mockImplementation((cidade: string, bairro: string) => {
      if (cidade === 'Cabedelo' && bairro === 'Camboinha') {
        return Promise.resolve({ valor: '6.00', zoneId: 'z6', prazoDias: 1 });
      }
      return Promise.reject(new BadRequestException('fora da área'));
    }),
  };
  const service = new OrdersService(
    prisma as unknown as PrismaService,
    emails as unknown as EmailDispatcherService,
    storage as unknown as StorageService,
    painel as unknown as PainelEventosService,
    settings as unknown as SettingsService,
    shipping as unknown as ShippingZonesService,
  );
  return { service, prisma, order, emails, storage, painel, settings, shipping };
}

describe('OrdersService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('pagina, filtra e devolve { data, meta }', async () => {
      const { service, prisma, order } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: '1' }], 45]);

      const res = await service.findAll({
        page: 2,
        limit: 20,
        status: 'RECEBIDO',
        paymentStatus: 'PAGO',
      } as never);

      expect(order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'RECEBIDO', paymentStatus: 'PAGO' },
          skip: 20,
          take: 20,
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        }),
      );
      expect(order.count).toHaveBeenCalledWith({
        where: { status: 'RECEBIDO', paymentStatus: 'PAGO' },
      });
      expect(res.data).toEqual([{ id: '1' }]);
      expect(res.meta).toMatchObject({
        total: 45,
        page: 2,
        limit: 20,
        totalPages: 3,
      });
    });
  });

  describe('findOne / findByTrackingToken', () => {
    it('lança 404 quando o pedido não existe', async () => {
      ctx.order.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(ctx.service.findByTrackingToken('t')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('rastreio público não seleciona dados pessoais do cliente', async () => {
      ctx.order.findUnique.mockResolvedValue({ number: 1 });
      await ctx.service.findByTrackingToken('tok');
      const arg = ctx.order.findUnique.mock.calls[0][0];
      expect(arg.where).toEqual({ trackingToken: 'tok' });
      expect(arg.select).not.toHaveProperty('customer');
      expect(arg.select).not.toHaveProperty('addressStreet');
      expect(arg.select).not.toHaveProperty('trackingToken');
    });

    it('rastreio devolve a URL da miniatura sem expor a chave do arquivo', async () => {
      ctx.order.findUnique.mockResolvedValue({
        number: 1,
        items: [
          {
            productName: 'Caneca',
            customization: { files: [{ storagePath: 'artes/o1/a.jpg' }] },
          },
          { productName: 'Copo', customization: null },
        ],
      });
      const res = await ctx.service.findByTrackingToken('tok');
      expect(res.items).toEqual([
        { productName: 'Caneca', previewUrl: 'https://r2/arte' },
        { productName: 'Copo', previewUrl: null },
      ]);
    });

    it('rastreio abre mesmo se o storage falhar', async () => {
      ctx.storage.gerarUrlPreview.mockRejectedValue(new Error('r2 fora'));
      ctx.order.findUnique.mockResolvedValue({
        number: 1,
        items: [{ customization: { files: [{ storagePath: 'x' }] } }],
      });
      const res = await ctx.service.findByTrackingToken('tok');
      expect(res.items).toEqual([{ previewUrl: null }]);
    });
  });

  describe('create', () => {
    const base = {
      customerId: 'c1',
      deliveryType: 'RETIRADA',
      subtotal: '100.00',
    };

    const entrega = {
      ...base,
      deliveryType: 'ENTREGA',
      addressCity: 'Cabedelo',
      addressNeighborhood: 'Camboinha',
    };

    it('calcula o frete pelo bairro e cria o primeiro histórico', async () => {
      ctx.order.create.mockResolvedValue({ id: 'o1' });
      await ctx.service.create(entrega as never);
      const { data } = ctx.order.create.mock.calls[0][0];
      expect(data.shippingFee).toBe('6.00');
      expect(data.shippingZoneId).toBe('z6');
      expect(data.total).toBe('106.00');
      expect(data.statusHistory).toEqual({ create: { toStatus: 'RECEBIDO' } });
    });

    it('recusa pedido novo com a loja pausada, usando o aviso salvo', async () => {
      ctx.settings.obter.mockResolvedValue({
        ...(await ctx.settings.obter()),
        ordersPaused: true,
        pausedMessage: 'Voltamos dia 10.',
      });
      await expect(ctx.service.create(base as never)).rejects.toThrow(
        'Voltamos dia 10.',
      );
      expect(ctx.order.create).not.toHaveBeenCalled();
    });

    it('com a loja pausada e sem aviso, usa a mensagem padrão', async () => {
      ctx.settings.obter.mockResolvedValue({
        ...(await ctx.settings.obter()),
        ordersPaused: true,
        pausedMessage: null,
      });
      await expect(ctx.service.create(base as never)).rejects.toThrow(
        /não está recebendo novos pedidos/,
      );
    });

    it('recusa retirada quando a loja desligou a retirada', async () => {
      ctx.settings.obter.mockResolvedValue({
        ...(await ctx.settings.obter()),
        allowPickup: false,
      });
      await expect(ctx.service.create(base as never)).rejects.toThrow(
        'A retirada na loja está indisponível.',
      );
      expect(ctx.order.create).not.toHaveBeenCalled();
    });

    it('recusa entrega quando a loja desligou a entrega', async () => {
      ctx.settings.obter.mockResolvedValue({
        ...(await ctx.settings.obter()),
        allowDelivery: false,
      });
      await expect(ctx.service.create(entrega as never)).rejects.toThrow(
        'A entrega está indisponível.',
      );
      expect(ctx.order.create).not.toHaveBeenCalled();
    });

    it('ignora frete e total enviados pelo navegador', async () => {
      ctx.order.create.mockResolvedValue({});
      await ctx.service.create({
        ...entrega,
        shippingFee: '0',
        total: '1.00',
      } as never);
      const { data } = ctx.order.create.mock.calls[0][0];
      expect(data.total).toBe('106.00');
      expect(data.shippingFee).toBe('6.00');
    });

    it('retirada não tem frete', async () => {
      ctx.order.create.mockResolvedValue({});
      await ctx.service.create({ ...base, shippingFee: '12.50' } as never);
      const { data } = ctx.order.create.mock.calls[0][0];
      expect(data.total).toBe('100.00');
      expect(data.shippingZoneId).toBeNull();
      expect(ctx.shipping.freteDe).not.toHaveBeenCalled();
    });

    it('recusa entrega fora da área', async () => {
      await expect(
        ctx.service.create({ ...entrega, addressCity: 'Santa Rita' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(ctx.order.create).not.toHaveBeenCalled();
    });

    it('P2003 vira 400', async () => {
      ctx.order.create.mockRejectedValue(prismaError('P2003'));
      await expect(ctx.service.create(base as never)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('update', () => {
    const atual = {
      id: 'o1',
      deliveryType: 'RETIRADA',
      subtotal: { toString: () => '100.00' },
      shippingFee: { toString: () => '10.00' },
    };

    it('404 se o pedido não existe', async () => {
      ctx.order.findUnique.mockResolvedValue(null);
      await expect(ctx.service.update('x', {})).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('exige endereço ao mudar para ENTREGA', async () => {
      ctx.order.findUnique.mockResolvedValue(atual);
      await expect(
        ctx.service.update('o1', { deliveryType: 'ENTREGA' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(ctx.order.update).not.toHaveBeenCalled();
    });

    it('recalcula o total quando o frete muda', async () => {
      ctx.order.findUnique.mockResolvedValue(atual);
      ctx.order.update.mockResolvedValue({});
      await ctx.service.update('o1', { shippingFee: '20.00' } as never);
      expect(ctx.order.update.mock.calls[0][0].data.total).toBe('120.00');
    });

    it('não recalcula o total quando ele é informado', async () => {
      ctx.order.findUnique.mockResolvedValue(atual);
      ctx.order.update.mockResolvedValue({});
      await ctx.service.update('o1', {
        shippingFee: '20.00',
        total: '1.00',
      } as never);
      expect(ctx.order.update.mock.calls[0][0].data.total).toBe('1.00');
    });
  });

  describe('updateStatus', () => {
    // Executa o callback da transação com um "tx" falso.
    function runTx(atual: unknown) {
      const tx = {
        order: {
          findUnique: vi.fn().mockResolvedValue(atual),
          update: vi.fn().mockResolvedValue({ id: 'o1' }),
        },
        orderStatusHistory: { create: vi.fn().mockResolvedValue({ id: 'h1' }) },
        notification: { create: vi.fn().mockResolvedValue({ id: 'n1' }) },
      };
      ctx.prisma.$transaction.mockImplementation(
        (cb: (t: typeof tx) => unknown) => cb(tx),
      );
      return tx;
    }

    it.each(['EM_PRODUCAO', 'PRONTO', 'ENTREGUE'])(
      'bloqueia %s se o pagamento não foi confirmado',
      async (status) => {
        const tx = runTx({
          id: 'o1',
          status: 'RECEBIDO',
          paymentStatus: 'PENDENTE',
        });
        await expect(
          ctx.service.updateStatus('o1', { status } as never),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(tx.order.update).not.toHaveBeenCalled();
        expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
      },
    );

    it('atualiza e grava histórico com o status anterior', async () => {
      const tx = runTx({
        id: 'o1',
        status: 'RECEBIDO',
        paymentStatus: 'PAGO',
        customer: { email: 'ana@exemplo.com' },
      });
      await ctx.service.updateStatus('o1', {
        status: 'EM_PRODUCAO',
        changedBy: 'Layne',
        origem: 'aba-1',
      } as never);
      expect(tx.order.update).toHaveBeenCalledWith({
        where: { id: 'o1' },
        data: { status: 'EM_PRODUCAO' },
      });
      expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
        data: {
          orderId: 'o1',
          fromStatus: 'RECEBIDO',
          toStatus: 'EM_PRODUCAO',
          changedBy: 'Layne',
        },
      });
      expect(ctx.painel.emitir).toHaveBeenCalledExactlyOnceWith(
        'fila',
        'aba-1',
      );
    });

    it('não avisa o painel se o status continua o mesmo ou a mudança é recusada', async () => {
      runTx({
        id: 'o1',
        status: 'EM_PRODUCAO',
        paymentStatus: 'PAGO',
        customer: { email: 'ana@exemplo.com' },
      });
      await ctx.service.updateStatus('o1', { status: 'EM_PRODUCAO' } as never);

      runTx({ id: 'o1', status: 'RECEBIDO', paymentStatus: 'PENDENTE' });
      await expect(
        ctx.service.updateStatus('o1', { status: 'PRONTO' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(ctx.painel.emitir).not.toHaveBeenCalled();
    });

    it('404 se o pedido não existe', async () => {
      runTx(null);
      await expect(
        ctx.service.updateStatus('x', { status: 'PRONTO' } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('remove', () => {
    it('P2025 vira 404 e P2002 vira 409', async () => {
      ctx.order.delete.mockRejectedValueOnce(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      ctx.order.delete.mockRejectedValueOnce(prismaError('P2002'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });
});
