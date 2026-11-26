import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import {
  visaoGeralQuerySchema,
  type VisaoGeralQuery,
} from './dashboard.schema.js';
import { AuthGuard } from '../auth/auth.guard.js';

/**
 * Endpoints exclusivos do painel da Layne (só leitura).
 */
@UseGuards(AuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('visao-geral')
  visaoGeral(@Query({ schema: visaoGeralQuerySchema }) query: VisaoGeralQuery) {
    return this.dashboardService.visaoGeral(query.periodo);
  }

  /** Bolinhas do menu lateral (produção e estoque). */
  @Get('contadores-menu')
  contadoresMenu() {
    return this.dashboardService.contadoresMenu();
  }

  /** Tela Fila de produção: todos os pedidos pagos em aberto, do mais antigo para o mais novo. */
  @Get('fila-producao')
  filaProducao() {
    return this.dashboardService.filaProducao();
  }
}
