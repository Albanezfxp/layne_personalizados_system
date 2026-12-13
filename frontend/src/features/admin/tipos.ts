/*
 * Tipos do painel administrativo. Os status espelham os enums do Prisma
 * (OrderStatus, DeliveryType). Os tipos de resposta do painel espelham
 * backend/src/modules/dashboard/dashboard.types.ts: se um mudar, o outro muda junto.
 */

import type { StatusPedido, TipoEntrega } from '../orders/tipos'

export type { StatusPedido, TipoEntrega }
export type StatusEmAberto = Exclude<StatusPedido, 'ENTREGUE'>

export type Periodo = 'hoje' | '7d' | 'mes'

/** Dia ou período livre escolhido no calendário (aaaa-mm-dd; `ate` inclusive; um dia só: `de` = `ate`). */
export interface FaixaDatas {
  de: string
  ate: string
}

/** O que o seletor da Visão geral entrega: um atalho fixo ou datas do calendário. */
export type FiltroPeriodo = Periodo | FaixaDatas

/** Tons dos pingos de tinta, usados nos ícones dos indicadores e alertas. */
export type Tom = 'rosa' | 'azul' | 'roxo' | 'amarelo'

export type IconeIndicador = 'dinheiro' | 'pedidos' | 'ticket' | 'producao'

export interface Indicador {
  id: string
  rotulo: string
  /** Centavos quando `formato` é "moeda". Null com os valores trancados. */
  valor: number | null
  formato: 'moeda' | 'numero'
  apoio: string
  icone: IconeIndicador
  tom: Tom
}

export interface PontoVendas {
  /** Rótulo no eixo X; pontos sem rótulo não aparecem no eixo. */
  rotuloEixo?: string
  /** Cabeçalho da dica ao passar o mouse ("Quarta, 11 nov"). */
  rotuloDica: string
  /** A API manda null com os valores trancados (`VisaoGeral.valoresBloqueados`): aí o gráfico não é desenhado. */
  valorCentavos: number
  pedidos: number
}

export interface SerieVendas {
  titulo: string
  descricao: string
  pontos: PontoVendas[]
  /** O último ponto ainda está acontecendo (hoje / esta hora): desenhado tracejado. */
  ultimoParcial: boolean
  rotuloParcial: string
}

export interface ContagemStatus {
  status: StatusPedido
  quantidade: number
}

export interface PedidoFila {
  /** Id do pedido, para abrir a ficha (GET /orders/:id). */
  id: string
  numero: string
  cliente: string
  produto: string
  quantidade: number
  entrega: TipoEntrega
  status: StatusEmAberto
  /** Data estimada, ISO (aaaa-mm-dd). Null quando o pedido não tem prazo estimado. */
  prazo: string | null
  /** Data e hora em que o pedido foi feito (ISO 8601). */
  criadoEm: string
  /** Produto e variação do 1º item: sem arte, o painel mostra a foto dele. */
  primeiroItem?: { productName: string; variantName: string | null } | null
  /** Id do ArtFile PREVIEW (miniatura). Null quando o pedido não tem arte do editor. */
  previewId?: string | null
  /** URL temporária da miniatura. Nula sem preview, com falha no storage ou na parte `fila-producao` do lote. */
  previewUrl?: string | null
  /** Quando `previewUrl` vence (ISO 8601). */
  previewExpiraEm?: string | null
  /** Segundos que restam a `previewUrl`, contados pelo servidor. */
  previewValidaPorSegundos?: number | null
}

export type IconeAlerta = 'estoque' | 'alerta'

export interface Alerta {
  id: string
  titulo: string
  apoio: string
  quantidade: number
  href: string
  icone: IconeAlerta
  tom: Tom
}

/** Pedido com pagamento aprovado, avisado no sino do painel. */
export interface VendaRecente {
  /** Id do pedido, para abrir a ficha. */
  id: string
  numero: string
  cliente: string
  valorCentavos: number
  /** Data e hora da aprovação do pagamento (ISO 8601). */
  pagoEm: string
}

/** Produto no ranking de vendas do período. */
export interface ProdutoVendido {
  nome: string
  /** Unidades em pedidos pagos. */
  quantidade: number
  /** Soma dos itens, sem frete. */
  valorCentavos: number | null
}

export interface VisaoGeral {
  /** Sem a senha do proprietário, os valores em dinheiro vêm nulos. */
  valoresBloqueados?: boolean
  indicadores: Indicador[]
  vendas: SerieVendas
  status: ContagemStatus[]
  fila: PedidoFila[]
  alertas: Alerta[]
  maisVendidos: ProdutoVendido[]
}

export interface ContadoresMenu {
  producao: number
  estoque: number
}
