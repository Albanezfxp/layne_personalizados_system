import { api } from '../../lib/api'
import { atualizarCache, CHAVES, descartarRespostasPendentes, invalidar } from '../admin/cacheDados'
import { ORIGEM_DESTA_ABA } from '../admin/eventosPainel'
import type { PedidoFila, Periodo } from '../admin/tipos'
import { useDadosEmCache } from '../admin/useDadosEmCache'
import type { PedidoDetalhe, PedidoResumo, RespostaLista, StatusPedido } from './tipos'

/** Limite máximo aceito pelo backend por página. */
const LIMITE = 100

export interface EstadoLista {
  pedidos: PedidoResumo[]
  /** Há uma busca em andamento, com ou sem pedidos na tela. */
  carregando: boolean
  erro: boolean
  /** Há uma resposta (mesmo que vazia) para mostrar. */
  temDados: boolean
  /** Carregamento de quando a tela abre sem nada guardado; as buscas seguintes são dentro do componente. */
  primeiraCarga: boolean
  recarregar: () => void
}

const SEM_PEDIDOS: PedidoResumo[] = []

/**
 * Lista de pedidos pagos: `GET /orders?paymentStatus=PAGO&limit=100`.
 * Pedidos sem pagamento confirmado ficam para a tela de Pagamentos.
 */
export function usePedidos(): EstadoLista {
  const { dados, buscando, erro, primeiraTentativa, recarregar } = useDadosEmCache(CHAVES.pedidos, () =>
    api<RespostaLista>(`/orders?paymentStatus=PAGO&limit=${LIMITE}`).then((r) => r.data),
  )
  const temDados = dados !== undefined

  return {
    pedidos: dados ?? SEM_PEDIDOS,
    carregando: buscando,
    erro,
    temDados,
    primeiraCarga: buscando && !temDados && primeiraTentativa,
    recarregar,
  }
}

export interface EstadoPedido {
  pedido: PedidoDetalhe | null
  /** Buscando sem ter o que mostrar. */
  carregando: boolean
  /** Buscando de novo, com a ficha anterior na tela. */
  atualizando: boolean
  erro: boolean
  recarregar: () => void
}

/** Ficha do pedido: `GET /orders/:id` (itens, personalização, pagamentos e histórico). */
export function usePedido(id: string | undefined): EstadoPedido {
  const { dados, buscando, erro, recarregar } = useDadosEmCache(id ? CHAVES.pedido(id) : undefined, () =>
    api<PedidoDetalhe>(`/orders/${id}`),
  )

  return {
    pedido: dados ?? null,
    carregando: buscando && !dados,
    atualizando: buscando && Boolean(dados),
    erro,
    recarregar,
  }
}

const PERIODOS: Periodo[] = ['hoje', '7d', 'mes']

/** Leva o novo status ao que está guardado; a Visão geral (contagens e fila) é buscada de novo. */
function aplicarStatusNoCache(id: string, status: StatusPedido) {
  descartarRespostasPendentes()
  atualizarCache<PedidoDetalhe>(CHAVES.pedido(id), (p) => ({ ...p, status }))
  atualizarCache<PedidoResumo[]>(CHAVES.pedidos, (lista) => lista.map((p) => (p.id === id ? { ...p, status } : p)))
  atualizarCache<PedidoFila[]>(CHAVES.fila, (fila) =>
    // Entregue sai da fila.
    status === 'ENTREGUE'
      ? fila.filter((p) => p.id !== id)
      : fila.map((p) => (p.id === id ? { ...p, status: status as PedidoFila['status'] } : p)),
  )
  PERIODOS.forEach((periodo) => invalidar(CHAVES.visaoGeral(periodo)))
}

/** Sem confirmação não dá para saber se a mudança valeu: nada do que ela afeta é reaproveitado. */
function invalidarPedido(id: string) {
  descartarRespostasPendentes()
  const afetadas = [CHAVES.pedido(id), CHAVES.pedidos, CHAVES.fila, ...PERIODOS.map(CHAVES.visaoGeral)]
  afetadas.forEach(invalidar)
}

/** `PATCH /orders/:id/status`. O backend registra o histórico e avisa o cliente por e-mail. */
export async function mudarStatus(id: string, status: StatusPedido) {
  try {
    await api<unknown>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, changedBy: 'Equipe Layne', origem: ORIGEM_DESTA_ABA }),
    })
  } catch (erro) {
    invalidarPedido(id)
    throw erro
  }
  aplicarStatusNoCache(id, status)
}
