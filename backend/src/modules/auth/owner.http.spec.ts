import { StandardSchemaValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthModule } from './auth.module.js';
import { PrismaService } from '../../database/prisma.service.js';
import { DashboardController } from '../dashboard/dashboard.controller.js';
import { DashboardService } from '../dashboard/dashboard.service.js';
import { PainelEventosService } from '../painel-eventos/painel-eventos.service.js';
import { PaymentsController } from '../payments/payments.controller.js';
import { PaymentsService } from '../payments/payments.service.js';
import { ShippingZonesController } from '../shipping-zones/shipping-zones.controller.js';
import { ShippingZonesService } from '../shipping-zones/shipping-zones.service.js';

const SENHA_DONO = 'Dono$987';

const visao = {
  indicadores: [
    { id: 'faturamento', formato: 'moeda', valor: 112_000, apoio: '12% acima' },
    { id: 'pedidos', formato: 'numero', valor: 10, apoio: '2 a mais' },
    { id: 'ticket', formato: 'moeda', valor: 11_200, apoio: 'R$ 12,00 acima' },
  ],
  vendas: { titulo: 'Vendas por dia', pontos: [{ valorCentavos: 5000, pedidos: 1 }] },
  maisVendidos: [{ nome: 'Caneca', quantidade: 4, valorCentavos: 9000 }],
  status: [],
  fila: [],
  alertas: [],
};
const resumoFrete = { grupos: 2, entregas: 3, freteArrecadado: '22.00' };

describe('Senha do proprietário (HTTP)', () => {
  let app: INestApplication;
  const salvo = { ...process.env };

  async function subir(senhaDono: string | undefined) {
    Object.assign(process.env, {
      ADMIN_EMAIL: 'admin@layne.com',
      ADMIN_PASSWORD: 'Senha$321',
      JWT_SECRET: 'x'.repeat(48),
      JWT_EXPIRES_IN: '8h',
      AUTH_COOKIE_NAME: 'layne_admin_token',
    });
    if (senhaDono === undefined) delete process.env.OWNER_PASSWORD;
    else process.env.OWNER_PASSWORD = senhaDono;

    const mod = await Test.createTestingModule({
      imports: [AuthModule],
      controllers: [DashboardController, ShippingZonesController, PaymentsController],
      providers: [
        {
          provide: DashboardService,
          useValue: {
            visaoGeral: async () => visao,
            lote: async () => ({ visaoGeral: visao }),
          },
        },
        { provide: ShippingZonesService, useValue: { painel: async () => ({ resumo: resumoFrete }) } },
        { provide: PaymentsService, useValue: { findAll: async () => ({ data: [] }) } },
        { provide: PainelEventosService, useValue: {} },
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  }

  async function logado() {
    const http = request.agent(app.getHttpServer());
    await http
      .post('/api/auth/login')
      .send({ email: 'admin@layne.com', senha: 'Senha$321' })
      .expect(200);
    return http;
  }

  type Agente = Awaited<ReturnType<typeof logado>>;

  async function conferirTrancado(http: Agente) {
    for (const rota of ['/api/dashboard/lote?incluir=visao-geral', '/api/dashboard/visao-geral']) {
      const r = await http.get(rota).expect(200);
      const v = r.body.visaoGeral ?? r.body;
      expect(v.valoresBloqueados).toBe(true);
      expect(v.indicadores.map((i: { valor: unknown }) => i.valor)).toEqual([null, 10, null]);
      expect(v.indicadores.map((i: { apoio: string }) => i.apoio)).toEqual(['', '2 a mais', '']);
      expect(v.vendas.pontos).toEqual([{ valorCentavos: null, pedidos: 1 }]);
      expect(v.maisVendidos).toEqual([{ nome: 'Caneca', quantidade: 4, valorCentavos: null }]);
      expect(r.headers['cache-control']).toBe('no-store');
    }
    const frete = await http.get('/api/shipping-zones/painel').expect(200);
    expect(frete.body.resumo).toEqual({ ...resumoFrete, freteArrecadado: null });
    await http.get('/api/payments').expect(403);
  }

  async function conferirLiberado(http: Agente) {
    const r = await http.get('/api/dashboard/lote?incluir=visao-geral').expect(200);
    expect(r.body.visaoGeral).toEqual({ ...visao, valoresBloqueados: false });
    const frete = await http.get('/api/shipping-zones/painel').expect(200);
    expect(frete.body.resumo.freteArrecadado).toBe('22.00');
    await http.get('/api/payments').expect(200);
  }

  const destravar = (http: Agente, senha = SENHA_DONO) =>
    http.post('/api/auth/proprietario').send({ senha });

  beforeEach(() => vi.useRealTimers());

  afterEach(async () => {
    vi.useRealTimers();
    await app.close();
    process.env = { ...salvo };
  });

  it('exige o login do painel em todas as rotas do proprietário', async () => {
    await subir(SENHA_DONO);
    const http = request(app.getHttpServer());
    await http.get('/api/auth/proprietario').expect(401);
    await http.post('/api/auth/proprietario').send({ senha: SENHA_DONO }).expect(401);
    await http.delete('/api/auth/proprietario').expect(401);
  });

  it('sem a senha do proprietário a API não devolve valores', async () => {
    await subir(SENHA_DONO);
    const http = await logado();
    const s = await http.get('/api/auth/proprietario').expect(200);
    expect(s.body).toEqual({ configurado: true, autorizado: false, segundosRestantes: 0 });
    await conferirTrancado(http);
  });

  it('sem OWNER_PASSWORD fica tudo trancado e a situação avisa', async () => {
    await subir(undefined);
    const http = await logado();
    const s = await http.get('/api/auth/proprietario').expect(200);
    expect(s.body.configurado).toBe(false);
    const r = await destravar(http, 'qualquer').expect(503);
    expect(r.body.message).toContain('OWNER_PASSWORD');
    await conferirTrancado(http);
  });

  it('senha errada: 403 (não derruba o login), sem cookie, e limita as tentativas', async () => {
    await subir(SENHA_DONO);
    const http = await logado();
    for (let i = 0; i < 5; i++) {
      const r = await destravar(http, 'errada').expect(403);
      expect(r.headers['set-cookie']).toBeUndefined();
    }
    await destravar(http).expect(429);
    await http.get('/api/auth/me').expect(200);
    await conferirTrancado(http);

    // Passada a janela, a senha certa volta a valer.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 15 * 60_000 + 1000);
    await destravar(http).expect(200);
  });

  it('senha certa libera com cookie httpOnly de 20 min; trancar volta a ocultar', async () => {
    await subir(SENHA_DONO);
    const http = await logado();
    const r = await destravar(http).expect(200);
    expect(r.body).toEqual({ configurado: true, autorizado: true, segundosRestantes: 1200 });
    const cookie = String(r.headers['set-cookie']);
    expect(cookie).toContain('layne_owner_token=');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Max-Age=1200/i);
    await conferirLiberado(http);

    await http.delete('/api/auth/proprietario').expect(204);
    await conferirTrancado(http);
  });

  it('autorização expirada não vale, mesmo com o cookie ainda enviado', async () => {
    await subir(SENHA_DONO);
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@layne.com', senha: 'Senha$321' });
    const sessao = String(login.headers['set-cookie']).match(/layne_admin_token=[^;]+/)![0];
    const dono = await request(app.getHttpServer())
      .post('/api/auth/proprietario')
      .set('Cookie', sessao)
      .send({ senha: SENHA_DONO })
      .expect(200);
    const autorizacao = String(dono.headers['set-cookie']).match(/layne_owner_token=[^;]+/)![0];
    const pedir = () =>
      request(app.getHttpServer())
        .get('/api/payments')
        .set('Cookie', `${sessao}; ${autorizacao}`);

    await pedir().expect(200);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 21 * 60_000);
    await pedir().expect(403);
  });

  it('não vale em outro login, e o token do painel não serve no lugar', async () => {
    await subir(SENHA_DONO);
    const http = await logado();
    const r = await destravar(http).expect(200);
    const autorizacao = String(r.headers['set-cookie']).match(/layne_owner_token=[^;]+/)![0];

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 5000);
    const outro = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@layne.com', senha: 'Senha$321' });
    const sessao = String(outro.headers['set-cookie']).match(/layne_admin_token=[^;]+/)![0];
    await request(app.getHttpServer())
      .get('/api/payments')
      .set('Cookie', `${sessao}; ${autorizacao}`)
      .expect(403);
    const tokenPainel = sessao.split('=')[1];
    await request(app.getHttpServer())
      .get('/api/payments')
      .set('Cookie', `${sessao}; layne_owner_token=${tokenPainel}`)
      .expect(403);
  });

  it('logout do painel apaga a autorização', async () => {
    await subir(SENHA_DONO);
    const http = await logado();
    await destravar(http).expect(200);
    const sair = await http.post('/api/auth/logout').expect(204);
    expect(String(sair.headers['set-cookie'])).toContain('layne_owner_token=;');
    await http.post('/api/auth/login').send({ email: 'admin@layne.com', senha: 'Senha$321' }).expect(200);
    await conferirTrancado(http);
  });
});
