import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';

const LIMITE = 5;
const JANELA_MS = 60_000;

/** Limite simples em memória: 5 tentativas de login por minuto por IP. */
@Injectable()
export class LoginRateLimitGuard implements CanActivate {
  private readonly tentativas = new Map<
    string,
    { n: number; inicio: number }
  >();

  /** Relógio injetável (propriedade, não parâmetro, para o Nest não tentar resolvê-lo). */
  agora: () => number = Date.now;

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const ip = req.ip ?? 'desconhecido';
    const t = this.agora();
    this.limparExpirados(t);
    const reg = this.tentativas.get(ip);
    if (!reg) {
      this.tentativas.set(ip, { n: 1, inicio: t });
      return true;
    }
    reg.n += 1;
    if (reg.n > LIMITE) {
      throw new HttpException(
        'Muitas tentativas de login. Aguarde um minuto e tente novamente.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }

  private limparExpirados(t: number) {
    for (const [ip, reg] of this.tentativas) {
      if (t - reg.inicio >= JANELA_MS) this.tentativas.delete(ip);
    }
  }
}
