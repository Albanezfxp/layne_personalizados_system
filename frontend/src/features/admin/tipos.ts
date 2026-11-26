/*
 * Tipos do painel administrativo. Os status espelham os enums do Prisma
 * (OrderStatus, DeliveryType). Os tipos de resposta do painel espelham
 * backend/src/modules/dashboard/dashboard.types.ts: se um mudar, o outro muda junto.
 */

export type StatusPedido = 'RECEBIDO' | 'AGUARDANDO_APROVACAO' | 'EM_PRODUCAO' | 'PRONTO' | 'ENTREGUE'
export type StatusEmAberto = Exclude<StatusPedido, 'ENTREGUE'>
export type TipoEntrega = 'RETIRADA' | 'ENTREGA'

export type Periodo = 'hoje' | '7d' | 'mes'

/** Tons dos pingos de tinta, usados nos ícones dos indicadores e alertas. */
export type Tom = 'rosa' | 'azul' | 'roxo' | 'amarelo'

export type IconeIndicador = 'dinheiro' | 'pedidos' | 'ticket' | 'producao'

export interface Indicador {
  id: string
  rotulo: string
  /** Centavos quando `formato` é "moeda". */
  valor: number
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
  /** Id do ArtFile PREVIEW (miniatura). Null quando o pedido não tem arte do editor. */
  previewId?: string | null
}

export type IconeAlerta = 'pix' | 'estoque' | 'alerta'

export interface Alerta {
  id: string
  titulo: string
  apoio: string
  quantidade: number
  href: string
  icone: IconeAlerta
  tom: Tom
}

export interface VisaoGeral {
  indicadores: Indicador[]
  vendas: SerieVendas
  status: ContagemStatus[]
  fila: PedidoFila[]
  alertas: Alerta[]
}

export interface ContadoresMenu {
  producao: number
  estoque: number
}
