import {
  StandardSchemaValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ArtFilesController } from '../art-files/art-files.controller.js';
import { ArtFilesService } from '../art-files/art-files.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { CustomersController } from '../customers/customers.controller.js';
import { CustomersService } from '../customers/customers.service.js';
import { ItemCustomizationsController } from '../item-customizations/item-customizations.controller.js';
import { ItemCustomizationsService } from '../item-customizations/item-customizations.service.js';
import { OrderItemsController } from '../order-items/order-items.controller.js';
import { OrderItemsService } from '../order-items/order-items.service.js';
import { OrdersController } from '../orders/orders.controller.js';
import { OrdersService } from '../orders/orders.service.js';
import { CheckoutController } from './checkout.controller.js';
import { CheckoutService } from './checkout.service.js';

const valido = {
  cliente: { name: 'Ana', email: 'ana@x.com', whatsapp: '(83) 99999-9999' },
  entrega: { deliveryType: 'RETIRADA' },
  itens: [{ produto: 'caneca', cor: 'branca', opcao: null, quantidade: 1 }],
};

describe('POST /checkout e rotas antigas (HTTP)', () => {
  let app: INestApplication;
  const salvo = { ...process.env };
  const finalizar = vi.fn().mockResolvedValue({
    id: 'o1',
    number: 1,
    trackingToken: 't',
    total: '10.00',
  });
  const vazio = {};

  beforeAll(async () => {
    Object.assign(process.env, {
      ADMIN_EMAIL: 'admin@layne.com',
      ADMIN_PASSWORD: 'Senha$321',
      JWT_SECRET: 'x'.repeat(48),
      JWT_EXPIRES_IN: '8h',
      AUTH_COOKIE_NAME: 'layne_admin_token',
    });
    const mod = await Test.createTestingModule({
      imports: [AuthModule],
      controllers: [
        CheckoutController,
        CustomersController,
        OrdersController,
        OrderItemsController,
        ItemCustomizationsController,
        ArtFilesController,
      ],
      providers: [
        { provide: CheckoutService, useValue: { finalizar } },
        { provide: CustomersService, useValue: vazio },
        { provide: OrdersService, useValue: vazio },
        { provide: OrderItemsService, useValue: vazio },
        { provide: ItemCustomizationsService, useValue: vazio },
        { provide: ArtFilesService, useValue: vazio },
      ],
    }).compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    process.env = salvo;
  });

  const http = () => request(app.getHttpServer());

  it('corpo válido sem login -> 201 com { id, number, trackingToken, total }', async () => {
    const r = await http().post('/api/checkout').send(valido).expect(201);
    expect(r.body).toEqual({
      id: 'o1',
      number: 1,
      trackingToken: 't',
      total: '10.00',
    });
  });

  it('corpo inválido -> 400', async () => {
    await http().post('/api/checkout').send({}).expect(400);
    await http()
      .post('/api/checkout')
      .send({ ...valido, itens: [] })
      .expect(400);
    await http()
      .post('/api/checkout')
      .send({
        ...valido,
        itens: [{ ...valido.itens[0], quantidade: 0 }],
      })
      .expect(400);
    // ENTREGA exige endereço.
    await http()
      .post('/api/checkout')
      .send({ ...valido, entrega: { deliveryType: 'ENTREGA' } })
      .expect(400);
  });

  it('preço, status e pagamento enviados pelo cliente nunca chegam ao service', async () => {
    finalizar.mockClear();
    await http()
      .post('/api/checkout')
      .send({
        ...valido,
        status: 'ENTREGUE',
        paymentStatus: 'PAGO',
        total: '0.01',
        entrega: { ...valido.entrega, shippingFee: '0', subtotal: '0.01' },
        itens: [
          { ...valido.itens[0], unitPrice: '0.01', totalPrice: '0.01', price: 1 },
        ],
      })
      .expect(201);
    const recebido = JSON.stringify(finalizar.mock.calls[0][0]);
    for (const campo of [
      'status',
      'paymentStatus',
      'total',
      'shippingFee',
      'subtotal',
      'unitPrice',
      'totalPrice',
      'price',
    ]) {
      expect(recebido).not.toContain(`"${campo}"`);
    }
  });

  it.each([
    ['/api/customers/upsert'],
    ['/api/orders'],
    ['/api/orders/abc/notify-received'],
    ['/api/order-items'],
    ['/api/item-customizations'],
    ['/api/art-files/from-rascunho'],
  ])('POST %s sem login -> 401', async (caminho) => {
    await http().post(caminho).send({}).expect(401);
  });
});
