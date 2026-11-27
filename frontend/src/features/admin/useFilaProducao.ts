import { useCallback, useEffect, useState } from 'react'
import { api } from '../../lib/api'
import type { PedidoFila } from './tipos'

export interface EstadoFila {
  pedidos: PedidoFila[]
  carregando: boolean
  erro: boolean
  /** Carregamento de quando a tela abre; as buscas seguintes são dentro do componente. */
  primeiraCarga: boolean
  recarregar: () => void
}

/** Fila de produção completa: `GET /dashboard/fila-producao` (pagos em aberto, mais antigo primeiro). */
export function useFilaProducao(): EstadoFila {
  const [estado, setEstado] = useState<{ pedidos: PedidoFila[]; carregando: boolean; erro: boolean }>({
    pedidos: [],
    carregando: true,
    erro: false,
  })
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    api<PedidoFila[]>('/dashboard/fila-producao')
      .then((pedidos) => ativo && setEstado({ pedidos, carregando: false, erro: false }))
      .catch(() => ativo && setEstado((e) => ({ ...e, carregando: false, erro: true })))
    return () => {
      ativo = false
    }
  }, [tentativa])

  // Recarrega sem limpar a lista: a tela não pisca depois de mudar um status.
  const recarregar = useCallback(() => {
    // Depois de um erro não há o que preservar: a nova tentativa mostra o carregamento.
    setEstado((e) => (e.erro ? { ...e, carregando: true, erro: false } : e))
    setTentativa((n) => n + 1)
  }, [])

  return { ...estado, primeiraCarga: estado.carregando && tentativa === 0, recarregar }
}
