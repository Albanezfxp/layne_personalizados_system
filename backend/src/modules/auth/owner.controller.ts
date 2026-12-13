import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { AuthConfig } from '../../config/auth.config.js';
import { AUTH_CONFIG } from './auth.constants.js';
import { AuthGuard, extrairToken } from './auth.guard.js';
import { senhaProprietarioSchema, type SenhaProprietarioDto } from './auth.schema.js';
import {
  COOKIE_PROPRIETARIO,
  DURACAO_PROPRIETARIO_S,
  opcoesCookieProprietario,
  OwnerService,
  type SituacaoProprietario,
} from './owner.service.js';

/** Trancar e destravar os valores do proprietário. Exige o login do painel. */
@UseGuards(AuthGuard)
@Controller('auth/proprietario')
export class OwnerController {
  constructor(
    private readonly owner: OwnerService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  situacao(@Req() req: Request): Promise<SituacaoProprietario> {
    return this.owner.situacao(req);
  }

  @Post()
  @HttpCode(200)
  async destravar(
    @Body({ schema: senhaProprietarioSchema }) dto: SenhaProprietarioDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SituacaoProprietario> {
    // O AuthGuard já garantiu que há login.
    const login = extrairToken(req, this.config.cookieName)!;
    const token = await this.owner.destravar(dto.senha, login);
    res.cookie(COOKIE_PROPRIETARIO, token, {
      ...opcoesCookieProprietario(this.config),
      maxAge: DURACAO_PROPRIETARIO_S * 1000,
    });
    return {
      configurado: true,
      autorizado: true,
      segundosRestantes: DURACAO_PROPRIETARIO_S,
    };
  }

  @Delete()
  @HttpCode(204)
  trancar(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(COOKIE_PROPRIETARIO, opcoesCookieProprietario(this.config));
  }
}
