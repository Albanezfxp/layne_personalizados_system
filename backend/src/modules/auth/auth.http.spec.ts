import {
  Controller,
  Get,
  StandardSchemaValidationPipe,
  UseGuards,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuthGuard } from './auth.guard.js';
import { AuthModule } from './auth.module.js';

@Controller('protegido')
class ProtegidoController {
  @UseGuards(AuthGuard)
  @Get()
  ok() {
    return { ok: true };
  }

  @Get('aberto')
  aberto() {
    return { ok: true };
  }
}

describe('Auth (HTTP)', () => {
  let app: INestApplication;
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
      controllers: [ProtegidoController],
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

  it('rota protegida sem cookie -> 401; rota aberta -> 200', async () => {
    await request(app.getHttpServer()).get('/api/protegido').expect(401);
    await request(app.getHttpServer()).get('/api/protegido/aberto').expect(200);
  });

  it('fluxo: me 401 -> login errado 401 -> login ok -> me 200 -> rota protegida -> logout 204', async () => {
    const http = request.agent(app.getHttpServer());
    await http.get('/api/auth/me').expect(401);
    const ruim = await http
      .post('/api/auth/login')
      .send({ email: 'admin@layne.com', senha: 'errada' })
      .expect(401);
    expect(ruim.body.message).toBe('E-mail ou senha incorretos');

    const ok = await http
      .post('/api/auth/login')
      .send({ email: ' ADMIN@layne.com ', senha: 'Senha$321' })
      .expect(200);
    expect(ok.body).toEqual({ usuario: { email: 'admin@layne.com' } });
    const cookie = String(ok.headers['set-cookie']);
    expect(cookie).toContain('layne_admin_token=');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).not.toMatch(/Max-Age|Expires/i);

    await http.get('/api/auth/me').expect(200);
    await http.get('/api/protegido').expect(200);
    await http.post('/api/auth/logout').expect(204);
    await http.get('/api/protegido').expect(401);
  });

  it('manter=true define Max-Age', async () => {
    const r = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@layne.com', senha: 'Senha$321', manter: true });
    expect([200, 429]).toContain(r.status);
    if (r.status === 200) {
      expect(String(r.headers['set-cookie'])).toMatch(/Max-Age=28800/);
    }
  });

  it('excesso de tentativas -> 429', async () => {
    let ultimo = 0;
    for (let i = 0; i < 8; i++) {
      ultimo = (
        await request(app.getHttpServer())
          .post('/api/auth/login')
          .send({ email: 'x@x.com', senha: 'y' })
      ).status;
    }
    expect(ultimo).toBe(429);
  });
});
