import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { numeroPedido } from '../emails/mails/formatacao.js';
import { StorageService } from '../storage/storage.service.js';
import {
  contagemPorStatus,
  montarIndicadores,
  paraCentavos,
  serieVendas,
  totais,
  type PagamentoPago,
} from './dashboard.mapper.js';
import {
  dataIso,
  inicioDoMes,
  intervaloDoPeriodo,
  mesLongo,
  somarDias,
} from './dashboard.periodo.js';
import type { ParteLote, Periodo } from './dashboard.schema.js';
import type {
  Alerta,
  ContadoresMenu,
  LoteDashboard,
  PedidoFila,
  ProdutoVendido,
  StatusEmAberto,
  StatusPedido,
  VendaRecente,
  VisaoGeral,
} from './dashboard.types.js';

/** Variação ativa com estoque nesse valor (ou menos) entra no alerta de estoque baixo. */
export const ESTOQUE_BAIXO_LIMITE = 5;
/** Quantos produtos entram no ranking da Visão geral. */
const LIMITE_MAIS_VENDIDOS = 5;
/** Só mostra o alerta da planilha se a importação com erro for recente. */
const DIAS_ALERTA_PLANILHA = 30;
/** Janela e quantidade máxima das vendas avisadas no sino. */
const DIAS_VENDAS_RECENTES = 7;
const LIMITE_VENDAS_RECENTES = 20;

const fmtDiaMes = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'America/Sao_Paulo',
});

/** Linha da fila como sai do banco. A chave do R2 só serve para assinar: nunca vai na resposta. */
interface ItemFila {
  pedido: PedidoFila;
  chavePreview: string | null;
}

const semMiniaturas = (itens: ItemFila[]) => itens.map((i) => i.pedido);

/**
 * Endpoints exclusivos do painel. Só leitura: este módulo nunca escreve no banco.
 * "Venda" = pagamento com status PAGO, contada na data de `paidAt`.
 */
@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /**
   * Calcula só as partes pedidas. A fila de produção, usada pela Visão geral e
   * pela tela Fila de produção, é consultada uma única vez.
   *
   * As miniaturas só são assinadas na parte `visao-geral`, a única que as mostra.
   * A parte `fila-producao` vem com `previewUrl` nulo: o painel a pede a cada 30s
   * para avisar pedidos novos, e a tela Fila de produção não tem miniaturas.
   */
  async lote(
    incluir: ParteLote[],
    periodo: Periodo,
    agora = new Date(),
  ): Promise<LoteDashboard> {
    const pedidas = new Set(incluir);
    let consultaFila: Promise<ItemFila[]> | undefined;
    const fila = () => (consultaFila ??= this.filaAberta());

    const [visaoGeral, vendasRecentes, filaProducao, contadoresMenu] =
      await Promise.all([
        pedidas.has('visao-geral')
          ? this.visaoGeral(periodo, agora, fila())
          : undefined,
        pedidas.has('vendas-recentes') ? this.vendasRecentes(agora) : undefined,
        pedidas.has('fila-producao') ? fila().then(semMiniaturas) : undefined,
        pedidas.has('contadores-menu') ? this.contadoresMenu() : undefined,
      ]);

    // As partes não pedidas ficam undefined e somem do JSON.
    return { visaoGeral, vendasRecentes, filaProducao, contadoresMenu };
  }

  async visaoGeral(
    periodo: Periodo,
    agora = new Date(),
    filaJaConsultada?: Promise<ItemFila[]>,
  ): Promise<VisaoGeral> {
    const intervalo = intervaloDoPeriodo(periodo, agora);
    const inicioMes = inicioDoMes(agora);

    const [
      pagamentosAtual,
      pagamentosAnterior,
      emAbertoPorStatus,
      entreguesNoMes,
      fila,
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
      (filaJaConsultada ?? this.filaAberta()).then((itens) =>
        this.comMiniaturas(itens),
      ),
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
    });

    const maisVendidos = await this.maisVendidos(
      pagamentosAtual.map((p) => p.orderId),
    );

    return {
      indicadores,
      vendas: serieVendas(periodo, pagamentosAtual, intervalo, agora),
      status,
      fila,
      alertas: this.alertas(estoque, importacao),
      maisVendidos,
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
  async filaProducao(): Promise<PedidoFila[]> {
    return this.comMiniaturas(await this.filaAberta());
  }

  /** Sino do painel: pedidos pagos nos últimos dias, do mais novo para o mais antigo. */
  async vendasRecentes(agora = new Date()): Promise<VendaRecente[]> {
    const pagamentos = await this.prisma.payment.findMany({
      where: {
        status: 'PAGO',
        paidAt: { gte: somarDias(agora, -DIAS_VENDAS_RECENTES) },
      },
      orderBy: { paidAt: 'desc' },
      distinct: ['orderId'],
      take: LIMITE_VENDAS_RECENTES,
      select: {
        orderId: true,
        amount: true,
        paidAt: true,
        order: {
          select: { number: true, customer: { select: { name: true } } },
        },
      },
    });
    return pagamentos.flatMap((p) =>
      p.paidAt
        ? [
            {
              id: p.orderId,
              numero: `#${numeroPedido(p.order.number)}`,
              cliente: p.order.customer.name,
              valorCentavos: paraCentavos(p.amount),
              pagoEm: p.paidAt.toISOString(),
            },
          ]
        : [],
    );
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

  /** Produtos com mais unidades nos pedidos informados; o empate sai pelo valor vendido. */
  private async maisVendidos(pedidos: string[]): Promise<ProdutoVendido[]> {
    if (pedidos.length === 0) return [];
    const linhas = await this.prisma.orderItem.groupBy({
      by: ['productName'],
      where: { orderId: { in: [...new Set(pedidos)] } },
      _sum: { quantity: true, totalPrice: true },
    });
    return linhas
      .map((l) => ({
        nome: l.productName,
        quantidade: l._sum.quantity ?? 0,
        valorCentavos: paraCentavos(l._sum.totalPrice ?? 0),
      }))
      .sort(
        (a, b) =>
          b.quantidade - a.quantidade || b.valorCentavos - a.valorCentavos,
      )
      .slice(0, LIMITE_MAIS_VENDIDOS);
  }

  /**
   * Pedidos pagos em aberto, do mais antigo para o mais novo.
   * O banco não guarda um "prazo prometido": para ENTREGA com zona de frete que
   * informa `estimatedDays`, estimamos criação + dias. Nos demais fica null.
   */
  private async filaAberta(): Promise<ItemFila[]> {
    const pedidos = await this.prisma.order.findMany({
      where: { paymentStatus: 'PAGO', status: { not: 'ENTREGUE' } },
      orderBy: { createdAt: 'asc' },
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
            variantName: true,
            quantity: true,
            customization: {
              select: {
                files: {
                  where: { type: 'PREVIEW' },
                  select: { id: true, storagePath: true },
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
      const preview = p.items.find((i) => i.customization?.files[0])
        ?.customization?.files[0];
      const pedido: PedidoFila = {
        id: p.id,
        numero: `#${numeroPedido(p.number)}`,
        cliente: p.customer.name,
        produto: extras > 0 ? `${primeiro} + ${extras}` : primeiro,
        quantidade: p.items.reduce((soma, i) => soma + i.quantity, 0),
        primeiroItem: p.items[0]
          ? {
              productName: p.items[0].productName,
              variantName: p.items[0].variantName ?? null,
            }
          : null,
        entrega: p.deliveryType,
        status: p.status as StatusEmAberto,
        prazo:
          p.deliveryType === 'ENTREGA' && dias != null
            ? dataIso(somarDias(p.createdAt, dias))
            : null,
        previewId: preview?.id ?? null,
        previewUrl: null,
        previewExpiraEm: null,
        previewValidaPorSegundos: null,
      };
      return { pedido, chavePreview: preview?.storagePath ?? null };
    });
  }

  /**
   * Põe na fila a URL temporária de cada miniatura. Assinar é cálculo local
   * (não consulta o banco nem o R2). Se o storage falhar, os campos ficam
   * nulos e o painel pede a URL por `GET /art-files/:id/download`.
   */
  private async comMiniaturas(itens: ItemFila[]): Promise<PedidoFila[]> {
    let falhas = 0;
    const fila = await Promise.all(
      itens.map(async ({ pedido, chavePreview }) => {
        if (!chavePreview) return pedido;
        try {
          const { url, expiraEm, validaPorSegundos } =
            await this.storage.gerarUrlPreview(chavePreview);
          return {
            ...pedido,
            previewUrl: url,
            previewExpiraEm: expiraEm.toISOString(),
            previewValidaPorSegundos: validaPorSegundos,
          };
        } catch {
          falhas++;
          return pedido;
        }
      }),
    );
    if (falhas > 0) {
      this.logger.warn(`Miniaturas da fila sem URL assinada: ${falhas}.`);
    }
    return fila;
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
    estoque: Awaited<ReturnType<DashboardService['estoqueBaixo']>>,
    importacao: Awaited<ReturnType<DashboardService['importacaoComErro']>>,
  ): Alerta[] {
    const alertas: Alerta[] = [];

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
