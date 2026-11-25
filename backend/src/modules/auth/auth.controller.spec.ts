import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it, vi } from 'vitest';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { configTeste } from './auth.test-helpers.js';

const controller = new AuthController(
  new AuthService(configTeste, new JwtService()),
  configTeste,
);
const res = () => ({ cookie: vi.fn(), clearCookie: vi.fn() });

describe('AuthController', () => {
  it('login ok define cookie httpOnly/lax/secure com maxAge quando manter=true', async () => {
    const r = res();
    const out = await controller.login(
      { email: 'admin@layne.com', senha: 'Senha$321', manter: true },
      r as never,
    );
    expect(out).toEqual({ usuario: { email: 'admin@layne.com' } });
    const [nome, token, opts] = r.cookie.mock.calls[0]!;
    expect(nome).toBe('layne_admin_token');
    expect(typeof token).toBe('string');
    expect(opts).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
      maxAge: 3_600_000,
    });
  });

  it('sem manter -> cookie de sessão (sem maxAge)', async () => {
    const r = res();
    await controller.login(
      { email: 'admin@layne.com', senha: 'Senha$321' },
      r as never,
    );
    expect(r.cookie.mock.calls[0]![2]).not.toHaveProperty('maxAge');
  });

  it('senha errada -> 401 e não define cookie', async () => {
    const r = res();
    await expect(
      controller.login({ email: 'admin@layne.com', senha: 'x' }, r as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(r.cookie).not.toHaveBeenCalled();
  });

  it('logout limpa o cookie', () => {
    const r = res();
    controller.logout(r as never);
    expect(r.clearCookie).toHaveBeenCalledWith(
      'layne_admin_token',
      expect.objectContaining({ path: '/' }),
    );
  });

  it('me sem cookie -> 401; com cookie -> usuário', async () => {
    await expect(
      controller.me({ headers: {}, cookies: {} } as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    const r = res();
    await controller.login(
      { email: 'admin@layne.com', senha: 'Senha$321' },
      r as never,
    );
    const token = r.cookie.mock.calls[0]![1] as string;
    await expect(
      controller.me({
        headers: {},
        cookies: { layne_admin_token: token },
      } as never),
    ).resolves.toEqual({ usuario: { email: 'admin@layne.com' } });
  });
});
