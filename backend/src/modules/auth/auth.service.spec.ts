import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from './auth.service.js';
import { configTeste } from './auth.test-helpers.js';

describe('AuthService', () => {
  let service: AuthService;
  beforeEach(() => {
    service = new AuthService(configTeste, new JwtService());
  });

  it('login ok devolve token verificável e e-mail normalizado', async () => {
    const r = await service.login('  admin@layne.COM ', 'Senha$321');
    expect(r.usuario.email).toBe('admin@layne.com');
    expect((await service.verificar(r.token)).email).toBe('admin@layne.com');
  });

  it('senha errada -> 401 genérico', async () => {
    const p = service.login('admin@layne.com', 'errada');
    await expect(p).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(p).rejects.toThrow('E-mail ou senha incorretos');
  });

  it('e-mail errado -> mesmo 401 genérico', async () => {
    await expect(service.login('outro@layne.com', 'Senha$321')).rejects.toThrow(
      'E-mail ou senha incorretos',
    );
  });

  it('token inválido -> 401', async () => {
    await expect(service.verificar('lixo')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('token assinado com outro segredo -> 401', async () => {
    const t = await new JwtService().signAsync(
      { email: 'admin@layne.com' },
      { secret: 'y'.repeat(48) },
    );
    await expect(service.verificar(t)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
