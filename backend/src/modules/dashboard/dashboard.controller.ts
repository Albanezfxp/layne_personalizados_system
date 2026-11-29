import {
  Controller,
  Get,
  Inject,
  Query,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthConfig } from '../../config/auth.config.js';
import { AUTH_CONFIG } from '../auth/auth.constants.js';
import { AuthService } from '../auth/auth.service.js';
import { PainelEventosService } from '../painel-eventos/painel-eventos.service.js';
import { DashboardService } from './dashboard.service.js';
import {
  loteQuerySchema,
  visaoGeralQuerySchema,
  type LoteQuery,
  type VisaoGeralQuery,
} from './dashboard.schema.js';
import { AuthGuard, extrairToken } from '../auth/auth.guard.js';

/**
 * Endpoints exclusivos do painel da Layne (só leitura).
 */
@UseGuards(AuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly eventosPainel: PainelEventosService,
    private readonly auth: AuthService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  /** Conexão aberta (SSE) que avisa quando há venda ou mudança de status. */
  @Sse('eventos')
  eventos(@Req() req: Request) {
    // O guard só confere o login na abertura: a conexão acaba junto com ele.
    const token = extrairToken(req, this.config.cookieName)!;
    return this.eventosPainel.fluxo(this.auth.expiraEm(token));
  }

  /** Várias consultas do painel numa só requisição (ver `parteLoteEnum`). */
  @Get('lote')
  lote(@Query({ schema: loteQuerySchema }) query: LoteQuery) {
    return this.dashboardService.lote(query.incluir, query.periodo);
  }

  @Get('visao-geral')
  visaoGeral(@Query({ schema: visaoGeralQuerySchema }) query: VisaoGeralQuery) {
    return this.dashboardService.visaoGeral(query.periodo);
  }

  /** Bolinhas do menu lateral (produção e estoque). */
  @Get('contadores-menu')
  contadoresMenu() {
    return this.dashboardService.contadoresMenu();
  }

  /** Sino do painel: pagamentos aprovados recentemente. */
  @Get('vendas-recentes')
  vendasRecentes() {
    return this.dashboardService.vendasRecentes();
  }

  /** Tela Fila de produção: todos os pedidos pagos em aberto, do mais antigo para o mais novo. */
  @Get('fila-producao')
  filaProducao() {
    return this.dashboardService.filaProducao();
  }
}
