import type { MetodoPagamento, PedidoDetalhe, StatusPagamento, StatusPedido } from './tipos'

interface MetaStatus {
  rotulo: string
  /** Sufixo das variáveis CSS --cor-status-<chave>, -fundo e -texto (styles/tokens.css). */
  chave: 'recebido' | 'producao' | 'pronto' | 'entregue'
  /** Posição na barra de etapas da fila (1 a 3). Entregue sai da fila. */
  etapa: number
}

/** Fonte única do status do pedido: loja, painel e fila usam este módulo. */
export const STATUS_PEDIDO: Record<StatusPedido, MetaStatus> = {
  RECEBIDO: { rotulo: 'Recebido', chave: 'recebido', etapa: 1 },
  EM_PRODUCAO: { rotulo: 'Em produção', chave: 'producao', etapa: 2 },
  PRONTO: { rotulo: 'Pronto', chave: 'pronto', etapa: 3 },
  ENTREGUE: { rotulo: 'Entregue', chave: 'entregue', etapa: 4 },
}

export const ORDEM_STATUS: StatusPedido[] = ['RECEBIDO', 'EM_PRODUCAO', 'PRONTO', 'ENTREGUE']

const posicaoStatus = (s: StatusPedido) => (ORDEM_STATUS.indexOf(s) + 1 || ORDEM_STATUS.length + 1) - 1

/**
 * Ordem das listas do painel: Recebido, Em produção, Pronto, Entregue (status desconhecido no fim).
 * A ordenação do JavaScript é estável: no mesmo status vale o critério seguinte ou a ordem de chegada.
 */
export const compararStatus = (a: { status: StatusPedido }, b: { status: StatusPedido }) =>
  posicaoStatus(a.status) - posicaoStatus(b.status)

/** A fila chega da API do mais antigo para o mais novo: aqui o último que entrou fica no topo do status. */
export const ordenarFila = <T extends { status: StatusPedido }>(fila: T[]) => [...fila].reverse().sort(compararStatus)

export const ETAPAS_FILA = 3

export const ROTULO_PAGAMENTO: Record<StatusPagamento, string> = {
  PENDENTE: 'Aguardando pagamento',
  PAGO: 'Pago',
  FALHOU: 'Pagamento falhou',
  EXPIRADO: 'Pagamento expirado',
  REEMBOLSADO: 'Reembolsado',
}

export const ROTULO_METODO: Record<MetodoPagamento, string> = {
  PIX: 'Pix',
  CREDITO: 'Cartão de crédito',
  DEBITO: 'Cartão de débito',
  Á_VISTA: 'À vista',
}

/** Só pedido pago entra na fila de produção (regra do CLAUDE.md). */
export const estaNaFila = (p: { paymentStatus: StatusPagamento }) => p.paymentStatus === 'PAGO'

export function proximoStatus(p: PedidoDetalhe): StatusPedido | null {
  if (!estaNaFila(p) || p.status === 'ENTREGUE') return null
  return ORDEM_STATUS[ORDEM_STATUS.indexOf(p.status) + 1] ?? null
}

/** Texto do botão principal da ficha, no que a equipe vai fazer (não no nome do status). */
export function rotuloAcao(p: PedidoDetalhe): string | null {
  switch (p.status) {
    case 'RECEBIDO':
      return 'Iniciar produção'
    case 'EM_PRODUCAO':
      return 'Marcar como pronto'
    case 'PRONTO':
      return p.deliveryType === 'ENTREGA' ? 'Marcar como enviado' : 'Marcar como retirado'
    default:
      return null
  }
}

export const codigoPedido = (numero: number) => `LAY-${numero}`
