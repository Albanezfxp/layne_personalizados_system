import { type IncomingMessage, get } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuthModule } from '../auth/auth.module.js';
import { DashboardController } from '../dashboard/dashboard.controller.js';
import { DashboardService } from '../dashboard/dashboard.service.js';
import { PainelEventosService } from './painel-eventos.service.js';

describe('GET /dashboard/eventos (HTTP)', () => {
  let app: INestApplication;
  let url: string;
  let cookie: string;
  const salvo = { ...process.env };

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
      controllers: [DashboardController],
      providers: [
        PainelEventosService,
        { provide: DashboardService, useValue: {} },
      ],
    }).compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    await app.listen(0);
    const { port } = app.getHttpServer().address() as AddressInfo;
    url = `http://127.0.0.1:${port}/api/dashboard/eventos`;

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@layne.com', senha: 'Senha$321' })
      .expect(200);
    cookie = String(login.headers['set-cookie']).split(';')[0];
  });

  afterAll(async () => {
    await app.close();
    process.env = salvo;
  });

  it('sem login -> 401', async () => {
    await request(app.getHttpServer())
      .get('/api/dashboard/eventos')
      .expect(401);
  });

  it('com login fica aberta e entrega o aviso emitido', async () => {
    const resposta = await new Promise<IncomingMessage>(
      (resolver, rejeitar) => {
        get(url, { headers: { cookie } }, resolver).on('error', rejeitar);
      },
    );
    try {
      expect(resposta.statusCode).toBe(200);
      expect(resposta.headers['content-type']).toContain('text/event-stream');
      expect(resposta.headers['x-accel-buffering']).toBe('no');

      resposta.setEncoding('utf8');
      let texto = '';
      const chegou = new Promise<void>((resolver) => {
        resposta.on('data', (pedaco: string) => {
          texto += pedaco;
          if (texto.includes('event: venda')) resolver();
        });
      });
      app.get(PainelEventosService).emitir('venda');
      await chegou;

      expect(texto).toMatch(/event: venda\n(id: .*\n)?data: \{\}\n\n/);
      expect(resposta.complete).toBe(false);
    } finally {
      resposta.destroy();
    }
  });
});
