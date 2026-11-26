import type { MetodoPagamento, PedidoDetalhe, StatusPagamento, StatusPedido } from './tipos'

interface MetaStatus {
  rotulo: string
  /** Sufixo das variáveis CSS --cor-status-<chave>, -fundo e -texto (styles/tokens.css). */
  chave: 'recebido' | 'aguardando' | 'producao' | 'pronto' | 'entregue'
}

export const STATUS_PEDIDO: Record<StatusPedido, MetaStatus> = {
  RECEBIDO: { rotulo: 'Recebido', chave: 'recebido' },
  AGUARDANDO_APROVACAO: { rotulo: 'Aguardando aprovação', chave: 'aguardando' },
  EM_PRODUCAO: { rotulo: 'Em produção', chave: 'producao' },
  PRONTO: { rotulo: 'Pronto', chave: 'pronto' },
  ENTREGUE: { rotulo: 'Entregue', chave: 'entregue' },
}

export const ORDEM_STATUS: StatusPedido[] = ['RECEBIDO', 'AGUARDANDO_APROVACAO', 'EM_PRODUCAO', 'PRONTO', 'ENTREGUE']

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

/** O cliente escolhe, por item, se quer aprovar a arte antes da produção. */
export const exigeAprovacao = (p: PedidoDetalhe) => p.items.some((i) => i.customization?.wantsArtApproval)

/** Etapas mostradas na barra da ficha: "aguardando aprovação" só existe quando o cliente pediu. */
export function etapasDoPedido(p: PedidoDetalhe): StatusPedido[] {
  return ORDEM_STATUS.filter((s) => s !== 'AGUARDANDO_APROVACAO' || exigeAprovacao(p) || p.status === s)
}

export function proximoStatus(p: PedidoDetalhe): StatusPedido | null {
  if (!estaNaFila(p) || p.status === 'ENTREGUE') return null
  const etapas = etapasDoPedido(p)
  return etapas[etapas.indexOf(p.status) + 1] ?? null
}

/** Texto do botão principal da ficha, no que a equipe vai fazer (não no nome do status). */
export function rotuloAcao(p: PedidoDetalhe): string | null {
  switch (p.status) {
    case 'RECEBIDO':
      return exigeAprovacao(p) ? 'Enviar arte para aprovação' : 'Iniciar produção'
    case 'AGUARDANDO_APROVACAO':
      return 'Arte aprovada · iniciar produção'
    case 'EM_PRODUCAO':
      return 'Marcar como pronto'
    case 'PRONTO':
      return p.deliveryType === 'ENTREGA' ? 'Marcar como enviado' : 'Marcar como retirado'
    default:
      return null
  }
}

export const codigoPedido = (numero: number) => `LAY-${numero}`
