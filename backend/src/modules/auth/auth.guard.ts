import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthConfig } from '../../config/auth.config.js';
import { AUTH_CONFIG } from './auth.constants.js';
import { AuthService, type UsuarioAutenticado } from './auth.service.js';

type RequisicaoAutenticada = Request & { usuario?: UsuarioAutenticado };

/** Extrai o JWT do cookie do painel ou de `Authorization: Bearer`. */
export function extrairToken(
  req: Pick<Request, 'headers' | 'cookies'>,
  cookieName: string,
): string | undefined {
  const cookie = (req.cookies as Record<string, unknown> | undefined)?.[
    cookieName
  ];
  if (typeof cookie === 'string' && cookie) return cookie;
  const [tipo, valor] = (req.headers.authorization ?? '').split(' ');
  return tipo === 'Bearer' && valor ? valor : undefined;
}

/** Protege rotas do painel admin. Uso: `@UseGuards(AuthGuard)`. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequisicaoAutenticada>();
    const token = extrairToken(req, this.config.cookieName);
    if (!token) throw new UnauthorizedException('Não autenticado');
    req.usuario = await this.auth.verificar(token);
    return true;
  }
}
