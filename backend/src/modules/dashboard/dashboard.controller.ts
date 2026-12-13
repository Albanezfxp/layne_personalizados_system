import {
  Controller,
  Get,
  Header,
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
import { OwnerService } from '../auth/owner.service.js';
import { protegerVisaoGeral } from './dashboard.sigilo.js';
import { PainelEventosService } from '../painel-eventos/painel-eventos.service.js';
import { DashboardService } from './dashboard.service.js';
import {
  loteQuerySchema,
  type Faixa,
  visaoGeralQuerySchema,
  type LoteQuery,
  type VisaoGeralQuery,
} from './dashboard.schema.js';
import { AuthGuard, extrairToken } from '../auth/auth.guard.js';

function faixaDaQuery(query: { de?: string; ate?: string }): Faixa | undefined {
  return query.de !== undefined && query.ate !== undefined
    ? { de: query.de, ate: query.ate }
    : undefined;
}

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
    private readonly owner: OwnerService,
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
  @Header('Cache-Control', 'no-store')
  async lote(
    @Query({ schema: loteQuerySchema }) query: LoteQuery,
    @Req() req: Request,
  ) {
    const lote = await this.dashboardService.lote(
      query.incluir,
      query.periodo,
      new Date(),
      faixaDaQuery(query),
    );
    if (!lote.visaoGeral) return lote;
    const liberado = await this.owner.autorizado(req);
    return {
      ...lote,
      visaoGeral: protegerVisaoGeral(lote.visaoGeral, liberado),
    };
  }

  @Get('visao-geral')
  @Header('Cache-Control', 'no-store')
  async visaoGeral(
    @Query({ schema: visaoGeralQuerySchema }) query: VisaoGeralQuery,
    @Req() req: Request,
  ) {
    const visao = await this.dashboardService.visaoGeral(
      query.periodo,
      new Date(),
      undefined,
      faixaDaQuery(query),
    );
    return protegerVisaoGeral(visao, await this.owner.autorizado(req));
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
