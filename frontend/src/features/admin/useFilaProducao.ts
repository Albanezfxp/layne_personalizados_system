import { CHAVES } from './cacheDados'
import { buscarNoPainel } from './loteDashboard'
import type { PedidoFila } from './tipos'
import { useDadosEmCache } from './useDadosEmCache'

export interface EstadoFila {
  pedidos: PedidoFila[]
  /** Buscando sem ter o que mostrar. */
  carregando: boolean
  /** Buscando de novo, com a fila anterior na tela. */
  atualizando: boolean
  erro: boolean
  /** Há uma resposta (mesmo que vazia) para mostrar. */
  temDados: boolean
  /** Carregamento de quando a tela abre sem nada guardado; as buscas seguintes são dentro do componente. */
  primeiraCarga: boolean
  recarregar: () => void
}

const SEM_PEDIDOS: PedidoFila[] = []

/** Fila de produção completa (pagos em aberto, mais antigo primeiro), pelo lote do painel. */
export function useFilaProducao(): EstadoFila {
  const { dados, buscando, erro, primeiraTentativa, recarregar } = useDadosEmCache(CHAVES.fila, () =>
    buscarNoPainel('fila-producao'),
  )
  const temDados = dados !== undefined

  return {
    pedidos: dados ?? SEM_PEDIDOS,
    carregando: buscando && !temDados,
    atualizando: buscando && temDados,
    erro,
    temDados,
    primeiraCarga: buscando && !temDados && primeiraTentativa,
    recarregar,
  }
}
