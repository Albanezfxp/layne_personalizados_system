import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it } from 'vitest';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { configTeste } from './auth.test-helpers.js';

const ctx = (req: object) =>
  ({
    switchToHttp: () => ({ getRequest: () => req }),
  }) as unknown as ExecutionContext;

describe('AuthGuard', () => {
  const service = new AuthService(configTeste, new JwtService());
  const guard = new AuthGuard(service, configTeste);

  it('sem token -> 401', async () => {
    await expect(
      guard.canActivate(ctx({ headers: {}, cookies: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('cookie válido -> libera e anexa usuário', async () => {
    const { token } = await service.login('admin@layne.com', 'Senha$321');
    const req: Record<string, unknown> = {
      headers: {},
      cookies: { layne_admin_token: token },
    };
    await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
    expect(req.usuario).toEqual({ email: 'admin@layne.com' });
  });

  it('Authorization Bearer válido -> libera', async () => {
    const { token } = await service.login('admin@layne.com', 'Senha$321');
    const req = { headers: { authorization: `Bearer ${token}` }, cookies: {} };
    await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
  });

  it('token inválido -> 401', async () => {
    const req = { headers: { authorization: 'Bearer lixo' }, cookies: {} };
    await expect(guard.canActivate(ctx(req))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
