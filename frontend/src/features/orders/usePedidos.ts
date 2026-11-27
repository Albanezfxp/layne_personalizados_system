import { useCallback, useEffect, useState } from 'react'
import { api } from '../../lib/api'
import type { PedidoDetalhe, PedidoResumo, RespostaLista, StatusPedido } from './tipos'

/** Limite máximo aceito pelo backend por página. */
const LIMITE = 100

export interface EstadoLista {
  pedidos: PedidoResumo[]
  carregando: boolean
  erro: boolean
  /** Carregamento de quando a tela abre; as buscas seguintes são dentro do componente. */
  primeiraCarga: boolean
  recarregar: () => void
}

/** Lista de pedidos: `GET /orders?limit=100`. */
export function usePedidos(): EstadoLista {
  const [estado, setEstado] = useState<{ pedidos: PedidoResumo[]; carregando: boolean; erro: boolean }>({
    pedidos: [],
    carregando: true,
    erro: false,
  })
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    api<RespostaLista>(`/orders?limit=${LIMITE}`)
      .then((r) => ativo && setEstado({ pedidos: r.data, carregando: false, erro: false }))
      .catch(() => ativo && setEstado((e) => ({ ...e, carregando: false, erro: true })))
    return () => {
      ativo = false
    }
  }, [tentativa])

  const recarregar = useCallback(() => {
    setEstado((e) => ({ ...e, carregando: true, erro: false }))
    setTentativa((n) => n + 1)
  }, [])

  return { ...estado, primeiraCarga: estado.carregando && tentativa === 0, recarregar }
}

export interface EstadoPedido {
  pedido: PedidoDetalhe | null
  carregando: boolean
  erro: boolean
  recarregar: () => void
}

/** Ficha do pedido: `GET /orders/:id` (itens, personalização, pagamentos e histórico). */
export function usePedido(id: string | undefined): EstadoPedido {
  const [estado, setEstado] = useState<{ id?: string; pedido: PedidoDetalhe | null; erro: boolean }>({
    pedido: null,
    erro: false,
  })
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    if (!id) return
    let ativo = true
    api<PedidoDetalhe>(`/orders/${id}`)
      .then((pedido) => ativo && setEstado({ id, pedido, erro: false }))
      .catch(() => ativo && setEstado({ id, pedido: null, erro: true }))
    return () => {
      ativo = false
    }
  }, [id, tentativa])

  // Depois de um erro, a nova tentativa volta a mostrar o carregamento.
  const recarregar = useCallback(() => {
    setEstado((e) => (e.erro ? { pedido: null, erro: false } : e))
    setTentativa((n) => n + 1)
  }, [])
  const atual = estado.id === id

  return {
    pedido: atual ? estado.pedido : null,
    carregando: Boolean(id) && !atual,
    erro: atual && estado.erro,
    recarregar,
  }
}

/** `PATCH /orders/:id/status`. O backend registra o histórico e avisa o cliente por e-mail. */
export function mudarStatus(id: string, status: StatusPedido) {
  return api<unknown>(`/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, changedBy: 'Equipe Layne' }),
  })
}
