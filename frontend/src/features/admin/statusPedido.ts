import type { StatusPedido } from './tipos'

interface MetaStatus {
  rotulo: string
  /** Posição na barra de etapas da fila (1 a 3). Entregue sai da fila. */
  etapa: number
  /** Sufixo das variáveis CSS --cor-status-<chave>, --cor-status-<chave>-fundo e -texto. */
  chave: 'recebido' | 'aguardando' | 'producao' | 'pronto' | 'entregue'
}

export const STATUS_PEDIDO: Record<StatusPedido, MetaStatus> = {
  RECEBIDO: { rotulo: 'Recebido', etapa: 1, chave: 'recebido' },
  /** Aprovação de arte é opcional (o cliente escolhe): ainda antes da produção, mesma etapa de Recebido. */
  AGUARDANDO_APROVACAO: { rotulo: 'Aguardando aprovação', etapa: 1, chave: 'aguardando' },
  EM_PRODUCAO: { rotulo: 'Em produção', etapa: 2, chave: 'producao' },
  PRONTO: { rotulo: 'Pronto', etapa: 3, chave: 'pronto' },
  ENTREGUE: { rotulo: 'Entregue', etapa: 4, chave: 'entregue' },
}

export const ORDEM_STATUS: StatusPedido[] = ['RECEBIDO', 'AGUARDANDO_APROVACAO', 'EM_PRODUCAO', 'PRONTO', 'ENTREGUE']

export const ETAPAS_FILA = 3
