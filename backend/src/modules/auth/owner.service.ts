import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { CookieOptions, Request } from 'express';
import type { AuthConfig } from '../../config/auth.config.js';
import { AUTH_CONFIG } from './auth.constants.js';
import { extrairToken } from './auth.guard.js';

/*
 * O painel tem um login só, usado pela equipe toda. Faturamento e outros totais
 * pedem, além dele, a senha do proprietário (`OWNER_PASSWORD`), que vale por
 * pouco tempo num cookie httpOnly assinado, preso àquele login.
 */

export const COOKIE_PROPRIETARIO = 'layne_owner_token';
export const DURACAO_PROPRIETARIO_S = 20 * 60;
export const MAXIMO_ERROS = 5;
export const JANELA_ERROS_MS = 15 * 60_000;

export const opcoesCookieProprietario = (
  config: Pick<AuthConfig, 'secureCookie'>,
): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: config.secureCookie,
  path: '/',
});

export interface SituacaoProprietario {
  /** Há `OWNER_PASSWORD` no servidor. Sem ela os valores ficam trancados. */
  configurado: boolean;
  autorizado: boolean;
  /** Segundos que restam, no relógio do servidor. 0 quando não autorizado. */
  segundosRestantes: number;
}

const sha256 = (valor: string) => createHash('sha256').update(valor).digest();

@Injectable()
export class OwnerService {
  /** Horários das senhas erradas. Um contador só: o login do painel é um só. */
  private erros: number[] = [];

  /** Relógio trocável nos testes. */
  agora: () => number = () => Date.now();

  constructor(
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
    private readonly jwt: JwtService,
  ) {
    if (this.configurado && config.ownerPassword === config.adminPassword) {
      new Logger(OwnerService.name).warn(
        'OWNER_PASSWORD é igual à ADMIN_PASSWORD: a equipe consegue ver os valores.',
      );
    }
  }

  get configurado(): boolean {
    return this.config.ownerPassword.trim().length > 0;
  }

  /** Confere a senha e devolve a autorização presa ao login informado. */
  async destravar(senha: string, login: string): Promise<string> {
    if (!this.configurado) {
      throw new ServiceUnavailableException(
        'Senha do proprietário não configurada no servidor (OWNER_PASSWORD).',
      );
    }
    const t = this.agora();
    this.erros = this.erros.filter((quando) => t - quando < JANELA_ERROS_MS);
    if (this.erros.length >= MAXIMO_ERROS) {
      throw new HttpException(
        'Muitas tentativas com senha errada. Aguarde 15 minutos e tente de novo.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    // Hashes de tamanho fixo, comparados em tempo constante.
    if (!timingSafeEqual(sha256(senha), sha256(this.config.ownerPassword))) {
      this.erros.push(t);
      // 403, não 401: o painel trata 401 como login expirado.
      throw new ForbiddenException('Senha incorreta.');
    }
    this.erros = [];
    return this.jwt.signAsync(
      { papel: 'proprietario', login: sha256(login).toString('hex') },
      { secret: this.segredo(), expiresIn: DURACAO_PROPRIETARIO_S },
    );
  }

  /** Segundos de autorização que a requisição ainda tem (0 = trancado). */
  async segundosRestantes(
    req: Pick<Request, 'headers' | 'cookies'>,
  ): Promise<number> {
    if (!this.configurado) return 0;
    const token = (req.cookies as Record<string, unknown> | undefined)?.[
      COOKIE_PROPRIETARIO
    ];
    const login = extrairToken(req, this.config.cookieName);
    if (typeof token !== 'string' || !token || !login) return 0;
    try {
      const dados = await this.jwt.verifyAsync<{
        papel?: string;
        login?: string;
        exp: number;
      }>(token, { secret: this.segredo() });
      if (dados.papel !== 'proprietario') return 0;
      if (dados.login !== sha256(login).toString('hex')) return 0;
      return Math.max(0, dados.exp - Math.floor(Date.now() / 1000));
    } catch {
      return 0;
    }
  }

  async autorizado(
    req: Pick<Request, 'headers' | 'cookies'>,
  ): Promise<boolean> {
    return (await this.segundosRestantes(req)) > 0;
  }

  async situacao(
    req: Pick<Request, 'headers' | 'cookies'>,
  ): Promise<SituacaoProprietario> {
    const segundosRestantes = await this.segundosRestantes(req);
    return {
      configurado: this.configurado,
      autorizado: segundosRestantes > 0,
      segundosRestantes,
    };
  }

  /**
   * Diferente do segredo do login (um token não vale no lugar do outro) e
   * derivado da senha: trocá-la derruba as autorizações já dadas.
   */
  private segredo(): string {
    return createHmac('sha256', this.config.jwtSecret)
      .update(`proprietario:${this.config.ownerPassword}`)
      .digest('hex');
  }
}
