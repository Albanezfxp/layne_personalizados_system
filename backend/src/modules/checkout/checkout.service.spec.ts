import { BadRequestException, ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock } from '../../common/testing/prisma-mock.js';
import type { EmailDispatcherService } from '../emails/email-dispatcher.service.js';
import type { OrdersService } from '../orders/orders.service.js';
import type { StorageService } from '../storage/storage.service.js';
import type { CheckoutDto } from './checkout.schema.js';
import { CheckoutService } from './checkout.service.js';
import type { PrecificacaoService } from './precificacao.service.js';

const RASC_HD = 'rascunhos/11111111-1111-1111-1111-111111111111.png';
const RASC_PV = 'rascunhos/22222222-2222-2222-2222-222222222222.webp';

function setup() {
  const prisma = {
    customer: modelMock(),
    order: modelMock(),
    orderItem: modelMock(),
    itemCustomization: modelMock(),
    notification: modelMock(),
    artFile: modelMock(),
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  const precificacao = { calcular: vi.fn() };
  const orders = {
    resolverFrete: vi
      .fn()
      .mockResolvedValue({ shippingFee: '10.00', shippingZoneId: 'z1' }),
    calcularTotal: vi.fn().mockReturnValue('45.90'),
  };
  const storage = { promoverRascunho: vi.fn(), remover: vi.fn() };
  const emails = { dispatch: vi.fn().mockResolvedValue(undefined) };
  const service = new CheckoutService(
    prisma as unknown as PrismaService,
    precificacao as unknown as PrecificacaoService,
    orders as unknown as OrdersService,
    storage as unknown as StorageService,
    emails as unknown as EmailDispatcherService,
  );

  precificacao.calcular.mockResolvedValue({
    itens: [
      {
        variantId: 'v1',
        productName: 'Caneca',
        variantName: 'Branca / 325ml',
        unitPrice: '17.95',
        totalPrice: '35.90',
      },
    ],
    subtotal: '35.90',
  });
  prisma.customer.upsert.mockResolvedValue({ id: 'c1', email: 'a@a.com' });
  prisma.order.create.mockResolvedValue({
    id: 'o1',
    number: 7,
    trackingToken: 'tok',
    total: '45.90',
  });
  prisma.orderItem.create.mockResolvedValue({ id: 'oi1' });
  prisma.itemCustomization.create.mockResolvedValue({ id: 'ic1' });
  prisma.notification.upsert.mockResolvedValue({ id: 'n1' });
  prisma.order.delete.mockResolvedValue({});
  storage.promoverRascunho.mockImplementation((chave: string) =>
    Promise.resolve({
      chave: `artes/o1/${chave.slice(10, 46)}.png`,
      contentType: 'image/png',
      tamanho: 1234,
    }),
  );
  storage.remover.mockResolvedValue(undefined);
  return { service, prisma, precificacao, orders, storage, emails };
}

const dto = (personalizada = true): CheckoutDto => ({
  cliente: { name: 'Ana', email: 'a@a.com', whatsapp: '83999999999' },
  entrega: {
    deliveryType: 'ENTREGA',
    addressZip: '58000000',
    addressStreet: 'Rua A',
    addressNumber: '1',
    addressNeighborhood: 'Manaíra',
    addressCity: 'João Pessoa',
    addressState: 'PB',
  },
  itens: [
    {
      produto: 'caneca',
      cor: 'branca',
      opcao: '325ml',
      quantidade: 2,
      ...(personalizada && {
        personalizacao: {
          mode: 'EDITOR_2D' as const,
          text: 'Oi',
          notes: null,
          designJson: { a: 1 },
          artes: [
            { type: 'FINAL_HD' as const, chaveRascunho: RASC_HD, width: 10, height: 20 },
            { type: 'PREVIEW' as const, chaveRascunho: RASC_PV },
          ],
        },
      }),
    },
  ],
});

describe('CheckoutService.finalizar', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it('grava pedido, item, personalização, notificação e promove as artes', async () => {
    const { service, prisma, storage, emails } = ctx;
    const res = await service.finalizar(dto());

    expect(res).toEqual({
      id: 'o1',
      number: 7,
      trackingToken: 'tok',
      total: '45.90',
    });
    expect(prisma.order.create.mock.calls[0][0].data).toMatchObject({
      customerId: 'c1',
      subtotal: '35.90',
      shippingFee: '10.00',
      shippingZoneId: 'z1',
      total: '45.90',
      statusHistory: { create: { toStatus: 'RECEBIDO' } },
    });
    expect(prisma.orderItem.create.mock.calls[0][0].data).toMatchObject({
      orderId: 'o1',
      variantId: 'v1',
      unitPrice: '17.95',
      quantity: 2,
      totalPrice: '35.90',
    });
    expect(prisma.itemCustomization.create).toHaveBeenCalledOnce();
    expect(prisma.notification.upsert.mock.calls[0][0]).toMatchObject({
      where: { dedupeKey: 'recebido:o1' },
      create: { type: 'PEDIDO_CONFIRMADO', recipient: 'a@a.com' },
    });
    expect(storage.promoverRascunho).toHaveBeenCalledTimes(2);
    expect(prisma.artFile.create).toHaveBeenCalledTimes(2);
    expect(prisma.artFile.create.mock.calls[0][0].data).toMatchObject({
      customizationId: 'ic1',
      type: 'FINAL_HD',
      mimeType: 'image/png',
      sizeBytes: 1234,
      width: 10,
      height: 20,
    });
    expect(emails.dispatch).toHaveBeenCalledWith('n1');
  });

  it('retirada não cobra frete e item sem personalização não cria arte', async () => {
    const { service, prisma, orders, storage } = ctx;
    const d = dto(false);
    d.entrega = { deliveryType: 'RETIRADA' };
    orders.resolverFrete.mockResolvedValueOnce({
      shippingFee: '0',
      shippingZoneId: null,
    });
    await service.finalizar(d);
    expect(orders.resolverFrete).toHaveBeenCalledWith({
      deliveryType: 'RETIRADA',
    });
    expect(orders.calcularTotal).toHaveBeenCalledWith('35.90', '0');
    expect(prisma.itemCustomization.create).not.toHaveBeenCalled();
    expect(storage.promoverRascunho).not.toHaveBeenCalled();
  });

  it('reaproveita o cliente existente pelo e-mail (upsert só atualiza nome/whatsapp)', async () => {
    const { service, prisma } = ctx;
    await service.finalizar(dto(false));
    expect(prisma.customer.upsert).toHaveBeenCalledWith({
      where: { email: 'a@a.com' },
      create: { name: 'Ana', email: 'a@a.com', whatsapp: '83999999999' },
      update: { name: 'Ana', whatsapp: '83999999999' },
    });
  });

  it('propaga item indisponível e estoque insuficiente sem gravar nada', async () => {
    const { service, prisma, precificacao } = ctx;
    precificacao.calcular.mockRejectedValueOnce(new BadRequestException('x'));
    await expect(service.finalizar(dto())).rejects.toBeInstanceOf(
      BadRequestException,
    );
    precificacao.calcular.mockRejectedValueOnce(new ConflictException('y'));
    await expect(service.finalizar(dto())).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('chave de rascunho inválida: 400 e nada é gravado', async () => {
    const { service, prisma, precificacao } = ctx;
    const d = dto();
    d.itens[0].personalizacao!.artes[0].chaveRascunho = 'rascunhos/../x.png';
    await expect(service.finalizar(d)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(precificacao.calcular).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('bairro fora da área: o erro do frete propaga antes da transação', async () => {
    const { service, prisma, orders } = ctx;
    orders.resolverFrete.mockRejectedValueOnce(new BadRequestException('fora'));
    await expect(service.finalizar(dto())).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('falha na promoção apaga o pedido, remove cópias já promovidas e não envia e-mail', async () => {
    const { service, prisma, storage, emails } = ctx;
    const expirou = new BadRequestException('A personalização expirou.');
    storage.promoverRascunho
      .mockResolvedValueOnce({
        chave: 'artes/o1/x.png',
        contentType: 'image/png',
        tamanho: 1,
      })
      .mockRejectedValueOnce(expirou);
    await expect(service.finalizar(dto())).rejects.toBe(expirou);
    expect(prisma.order.delete).toHaveBeenCalledWith({ where: { id: 'o1' } });
    expect(storage.remover).toHaveBeenCalledWith('artes/o1/x.png');
    expect(emails.dispatch).not.toHaveBeenCalled();
  });

  it('o e-mail só é disparado depois do commit', async () => {
    const { service, prisma, emails } = ctx;
    prisma.$transaction.mockImplementationOnce(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        const r = await fn(prisma);
        expect(emails.dispatch).not.toHaveBeenCalled();
        return r;
      },
    );
    await service.finalizar(dto(false));
    expect(emails.dispatch).toHaveBeenCalledOnce();
  });

  it('transação que falha não dispara e-mail nem promove artes', async () => {
    const { service, prisma, storage, emails } = ctx;
    prisma.orderItem.create.mockRejectedValueOnce(new Error('boom'));
    await expect(service.finalizar(dto())).rejects.toThrow('boom');
    expect(storage.promoverRascunho).not.toHaveBeenCalled();
    expect(emails.dispatch).not.toHaveBeenCalled();
  });
});
