import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { numeroPedido } from '../emails/mails/formatacao.js';
import {
  contagemPorStatus,
  montarIndicadores,
  paraCentavos,
  serieVendas,
  totais,
  type PagamentoPago,
} from './dashboard.mapper.js';
import {
  HORA_MS,
  dataIso,
  inicioDoMes,
  intervaloDoPeriodo,
  mesLongo,
  somarDias,
} from './dashboard.periodo.js';
import type { Periodo } from './dashboard.schema.js';
import type {
  Alerta,
  ContadoresMenu,
  PedidoFila,
  StatusEmAberto,
  StatusPedido,
  VisaoGeral,
} from './dashboard.types.js';

/** Variação ativa com estoque nesse valor (ou menos) entra no alerta de estoque baixo. */
export const ESTOQUE_BAIXO_LIMITE = 5;
/** Quantos pedidos aparecem na fila resumida da Visão geral. */
const FILA_RESUMO = 6;
/** Só mostra o alerta da planilha se a importação com erro for recente. */
const DIAS_ALERTA_PLANILHA = 30;

const fmtDiaMes = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'America/Sao_Paulo',
});

function plural(n: number, singular: string, pluralTexto: string): string {
  return n === 1 ? singular : pluralTexto;
}

/**
 * Endpoints exclusivos do painel. Só leitura: este módulo nunca escreve no banco.
 * "Venda" = pagamento com status PAGO, contada na data de `paidAt`.
 */
@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async visaoGeral(periodo: Periodo, agora = new Date()): Promise<VisaoGeral> {
    const intervalo = intervaloDoPeriodo(periodo, agora);
    const inicioMes = inicioDoMes(agora);

    const [
      pagamentosAtual,
      pagamentosAnterior,
      emAbertoPorStatus,
      entreguesNoMes,
      fila,
      pix,
      estoque,
      importacao,
    ] = await Promise.all([
      this.pagamentosPagos(intervalo.inicio, intervalo.fim),
      this.pagamentosPagos(intervalo.anteriorInicio, intervalo.anteriorFim),
      this.prisma.order.groupBy({
        by: ['status'],
        where: { paymentStatus: 'PAGO', status: { not: 'ENTREGUE' } },
        _count: { _all: true },
      }),
      this.prisma.order.count({
        where: {
          paymentStatus: 'PAGO',
          status: 'ENTREGUE',
          statusHistory: {
            some: { toStatus: 'ENTREGUE', createdAt: { gte: inicioMes } },
          },
        },
      }),
      this.filaAberta(FILA_RESUMO),
      this.pixAguardando(agora),
      this.estoqueBaixo(),
      this.importacaoComErro(agora),
    ]);

    const contagens: Partial<Record<StatusPedido, number>> = {
      ENTREGUE: entreguesNoMes,
    };
    for (const linha of emAbertoPorStatus) {
      contagens[linha.status as StatusPedido] = linha._count._all;
    }
    const status = contagemPorStatus(contagens);
    const emAberto = status
      .filter((s) => s.status !== 'ENTREGUE')
      .reduce((total, s) => total + s.quantidade, 0);

    const indicadores = montarIndicadores({
      periodo,
      atual: totais(pagamentosAtual),
      anterior: totais(pagamentosAnterior),
      mesAnterior: mesLongo(intervalo.anteriorInicio),
      emAberto,
      emProducao: contagens.EM_PRODUCAO ?? 0,
      pixAguardando: pix.quantidade,
    });

    return {
      indicadores,
      vendas: serieVendas(periodo, pagamentosAtual, intervalo, agora),
      status,
      fila,
      alertas: this.alertas(pix, estoque, importacao),
    };
  }

  async contadoresMenu(): Promise<ContadoresMenu> {
    const [producao, estoque] = await Promise.all([
      this.prisma.order.count({
        where: { paymentStatus: 'PAGO', status: 'EM_PRODUCAO' },
      }),
      this.prisma.productVariant.count({ where: this.filtroEstoqueBaixo() }),
    ]);
    return { producao, estoque };
  }

  /** Fila de produção completa: todos os pedidos pagos em aberto, do mais antigo para o mais novo. */
  filaProducao(): Promise<PedidoFila[]> {
    return this.filaAberta();
  }

  // ───────────────────────────── Consultas ─────────────────────────────

  private async pagamentosPagos(
    inicio: Date,
    fim: Date,
  ): Promise<PagamentoPago[]> {
    const linhas = await this.prisma.payment.findMany({
      where: { status: 'PAGO', paidAt: { gte: inicio, lte: fim } },
      select: { orderId: true, amount: true, paidAt: true },
    });
    return linhas.flatMap((l) =>
      l.paidAt
        ? [
            {
              orderId: l.orderId,
              centavos: paraCentavos(l.amount),
              paidAt: l.paidAt,
            },
          ]
        : [],
    );
  }

  /**
   * Pedidos pagos em aberto, do mais antigo para o mais novo.
   * O banco não guarda um "prazo prometido": para ENTREGA com zona de frete que
   * informa `estimatedDays`, estimamos criação + dias. Nos demais fica null.
   * Sem `take`, devolve a fila inteira.
   */
  private async filaAberta(take?: number): Promise<PedidoFila[]> {
    const pedidos = await this.prisma.order.findMany({
      where: { paymentStatus: 'PAGO', status: { not: 'ENTREGUE' } },
      orderBy: { createdAt: 'asc' },
      ...(take !== undefined && { take }),
      select: {
        id: true,
        number: true,
        status: true,
        deliveryType: true,
        createdAt: true,
        customer: { select: { name: true } },
        shippingZone: { select: { estimatedDays: true } },
        items: {
          select: {
            productName: true,
            quantity: true,
            customization: {
              select: {
                files: {
                  where: { type: 'PREVIEW' },
                  select: { id: true },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });
    return pedidos.map((p) => {
      const dias = p.shippingZone?.estimatedDays;
      const primeiro = p.items[0]?.productName ?? 'Pedido sem itens';
      const extras = p.items.length - 1;
      return {
        id: p.id,
        numero: `#${numeroPedido(p.number)}`,
        cliente: p.customer.name,
        produto: extras > 0 ? `${primeiro} + ${extras}` : primeiro,
        quantidade: p.items.reduce((soma, i) => soma + i.quantity, 0),
        entrega: p.deliveryType,
        status: p.status as StatusEmAberto,
        prazo:
          p.deliveryType === 'ENTREGA' && dias != null
            ? dataIso(somarDias(p.createdAt, dias))
            : null,
        previewId:
          p.items.find((i) => i.customization?.files[0])?.customization
            ?.files[0]?.id ?? null,
      };
    });
  }

  private async pixAguardando(agora: Date) {
    const pendentes = await this.prisma.payment.findMany({
      where: {
        method: 'PIX',
        status: 'PENDENTE',
        pixExpiresAt: { gt: agora },
      },
      select: { pixExpiresAt: true },
    });
    const expiracoes = pendentes.flatMap((p) =>
      p.pixExpiresAt ? [p.pixExpiresAt.getTime()] : [],
    );
    const proxima = expiracoes.length ? Math.min(...expiracoes) : null;
    const minutos =
      proxima === null
        ? null
        : Math.max(1, Math.ceil((proxima - agora.getTime()) / (HORA_MS / 60)));
    return { quantidade: pendentes.length, minutosParaExpirar: minutos };
  }

  private filtroEstoqueBaixo() {
    return {
      active: true,
      stock: { lte: ESTOQUE_BAIXO_LIMITE },
      product: { active: true },
    };
  }

  private async estoqueBaixo() {
    const variacoes = await this.prisma.productVariant.findMany({
      where: this.filtroEstoqueBaixo(),
      orderBy: [{ stock: 'asc' }, { createdAt: 'asc' }],
      select: {
        size: true,
        color: { select: { name: true } },
        product: { select: { name: true } },
      },
    });
    const nomes = variacoes.map((v) =>
      [v.product.name, v.color?.name, v.size].filter(Boolean).join(' · '),
    );
    return { quantidade: variacoes.length, nomes };
  }

  private async importacaoComErro(agora: Date) {
    const desde = somarDias(agora, -DIAS_ALERTA_PLANILHA);
    return this.prisma.importJob.findFirst({
      where: { errorRows: { gt: 0 }, createdAt: { gte: desde } },
      orderBy: { createdAt: 'desc' },
      select: { errorRows: true, createdAt: true },
    });
  }

  // ───────────────────────────── Alertas ─────────────────────────────

  private alertas(
    pix: Awaited<ReturnType<DashboardService['pixAguardando']>>,
    estoque: Awaited<ReturnType<DashboardService['estoqueBaixo']>>,
    importacao: Awaited<ReturnType<DashboardService['importacaoComErro']>>,
  ): Alerta[] {
    const alertas: Alerta[] = [];

    if (pix.quantidade > 0) {
      alertas.push({
        id: 'pix',
        titulo: 'Pix aguardando pagamento',
        apoio:
          pix.minutosParaExpirar === null
            ? ''
            : `${plural(pix.quantidade, 'Expira', 'O primeiro expira')} em ${pix.minutosParaExpirar} min`,
        quantidade: pix.quantidade,
        href: '/admin/pagamentos',
        icone: 'pix',
        tom: 'azul',
      });
    }

    if (estoque.quantidade > 0) {
      const [a, b] = estoque.nomes;
      const resto = estoque.quantidade - Math.min(2, estoque.nomes.length);
      const lista = b ? `${a} e ${b}` : a;
      alertas.push({
        id: 'estoque',
        titulo: 'Estoque baixo',
        apoio: resto > 0 ? `${lista} e mais ${resto}` : lista,
        quantidade: estoque.quantidade,
        href: '/admin/estoque',
        icone: 'estoque',
        tom: 'rosa',
      });
    }

    if (importacao) {
      alertas.push({
        id: 'planilha',
        titulo: 'Linhas com erro na planilha',
        apoio: `Importação de ${fmtDiaMes.format(importacao.createdAt)}`,
        quantidade: importacao.errorRows,
        href: '/admin/importar',
        icone: 'alerta',
        tom: 'roxo',
      });
    }

    return alertas;
  }
}
