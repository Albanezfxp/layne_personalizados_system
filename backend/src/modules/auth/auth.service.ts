import { createHash, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthConfig } from '../../config/auth.config.js';
import {
  AUTH_CONFIG,
  MENSAGEM_CREDENCIAIS_INVALIDAS,
} from './auth.constants.js';

export interface UsuarioAutenticado {
  email: string;
}

const sha256 = (valor: string) => createHash('sha256').update(valor).digest();
const normalizarEmail = (email: string) => email.trim().toLowerCase();

@Injectable()
export class AuthService {
  constructor(
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
    private readonly jwt: JwtService,
  ) {}

  /** Valida o login único do .env (sem banco) e devolve o JWT. */
  async login(
    email: string,
    senha: string,
  ): Promise<{ token: string; usuario: UsuarioAutenticado }> {
    // Compara hashes de tamanho fixo em tempo constante; avalia os dois lados sempre.
    const emailOk = timingSafeEqual(
      sha256(normalizarEmail(email)),
      sha256(normalizarEmail(this.config.adminEmail)),
    );
    const senhaOk = timingSafeEqual(
      sha256(senha),
      sha256(this.config.adminPassword),
    );
    if (!(emailOk && senhaOk)) {
      throw new UnauthorizedException(MENSAGEM_CREDENCIAIS_INVALIDAS);
    }
    const usuario = { email: normalizarEmail(this.config.adminEmail) };
    const token = await this.jwt.signAsync(usuario, {
      secret: this.config.jwtSecret,
      expiresIn: this.config.expiresInSeconds,
    });
    return { token, usuario };
  }

  async verificar(token: string): Promise<UsuarioAutenticado> {
    try {
      const payload = await this.jwt.verifyAsync<UsuarioAutenticado>(token, {
        secret: this.config.jwtSecret,
      });
      return { email: payload.email };
    } catch {
      throw new UnauthorizedException('Sessão inválida ou expirada');
    }
  }

  /** Quando o login vence. Só para token já conferido por `verificar`. */
  expiraEm(token: string): Date {
    const payload = this.jwt.decode<{ exp?: number } | null>(token);
    return new Date((payload?.exp ?? 0) * 1000);
  }
}
