import { HttpException, type ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { LoginRateLimitGuard } from './login-rate-limit.guard.js';

const ctx = (ip: string) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ ip }) }),
  }) as unknown as ExecutionContext;

describe('LoginRateLimitGuard', () => {
  it('bloqueia a 6ª tentativa com 429 e libera após a janela', () => {
    let agora = 0;
    const guard = new LoginRateLimitGuard();
    guard.agora = () => agora;
    for (let i = 0; i < 5; i++) {
      expect(guard.canActivate(ctx('1.1.1.1'))).toBe(true);
    }
    let status = 0;
    try {
      guard.canActivate(ctx('1.1.1.1'));
    } catch (e) {
      status = (e as HttpException).getStatus();
    }
    expect(status).toBe(429);
    expect(guard.canActivate(ctx('2.2.2.2'))).toBe(true);
    agora = 60_001;
    expect(guard.canActivate(ctx('1.1.1.1'))).toBe(true);
  });
});
