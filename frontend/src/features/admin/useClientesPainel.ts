import { useMemo } from 'react'
import { api } from '../../lib/api'
import type { PedidoResumo } from '../orders/tipos'
import { usePedidos } from '../orders/usePedidos'
import { CHAVES } from './cacheDados'
import { useDadosEmCache } from './useDadosEmCache'

/** Linha de `GET /customers`. */
interface ClienteApi {
  id: string
  name: string
  email: string
  whatsapp: string
  createdAt: string
}

export type Fase = 'fiel' | 'recorrente' | 'novo' | 'nunca'

export const ROTULO_FASE: Record<Fase, string> = {
  fiel: 'Fiel',
  recorrente: 'Recorrente',
  novo: '1ª compra',
  nunca: 'Nunca comprou',
}

/** Dias sem comprar para o cliente entrar em "Sumiram". */
export const DIAS_SUMIDO = 60

export interface ClientePainel {
  id: string
  nome: string
  email: string
  whatsapp: string
  /** Pedidos pagos deste cliente (mesmo e-mail), do mais recente ao mais antigo. */
  compras: number
  gastoCentavos: number
  ticketCentavos: number
  /** Dias desde a última compra; `null` se nunca comprou. */
  dias: number | null
  fase: Fase
  /** Já comprou, mas faz mais de DIAS_SUMIDO dias. */
  sumiu: boolean
}

function faseDe(compras: number): Fase {
  if (compras >= 4) return 'fiel'
  if (compras >= 2) return 'recorrente'
  return compras === 1 ? 'novo' : 'nunca'
}

const emCentavos = (valor: string) => Math.round(Number(valor) * 100) || 0
const SEM_CLIENTES: ClientePainel[] = []

/**
 * Clientes com o histórico de compras. O vínculo é pelo e-mail: ele é único no cadastro e o
 * checkout reaproveita o cliente por ele, então todo pedido pago de um e-mail cai na mesma ficha.
 * Só conta pedidos pagos (os mesmos da tela de Pedidos).
 */
export function useClientesPainel() {
  const cadastro = useDadosEmCache(CHAVES.clientes, () =>
    api<{ data: ClienteApi[] }>('/customers?limit=100').then((r) => r.data),
  )
  const compras = usePedidos()
  const { pedidos } = compras

  const clientes = useMemo(() => {
    if (!cadastro.dados) return SEM_CLIENTES
    const porCliente = new Map<string, PedidoResumo[]>()
    for (const p of pedidos) porCliente.set(p.customer.id, [...(porCliente.get(p.customer.id) ?? []), p])
    const agora = Date.now()
    return cadastro.dados.map((c): ClientePainel => {
      const lista = porCliente.get(c.id) ?? []
      const gasto = lista.reduce((t, p) => t + emCentavos(p.total), 0)
      const ultima = lista.reduce<string | null>((m, p) => (m && m > p.createdAt ? m : p.createdAt), null)
      const dias = ultima ? Math.max(0, Math.floor((agora - new Date(ultima).getTime()) / 86_400_000)) : null
      return {
        id: c.id,
        nome: c.name,
        email: c.email,
        whatsapp: c.whatsapp,
        compras: lista.length,
        gastoCentavos: gasto,
        ticketCentavos: lista.length ? Math.round(gasto / lista.length) : 0,
        dias,
        fase: faseDe(lista.length),
        sumiu: dias !== null && dias > DIAS_SUMIDO,
      }
    })
  }, [cadastro.dados, pedidos])

  // Sem os pedidos, todos pareceriam "Nunca comprou": só há o que mostrar com as duas respostas.
  const temDados = cadastro.dados !== undefined && compras.temDados
  const buscando = cadastro.buscando || compras.carregando
  const erro = cadastro.erro || compras.erro

  function recarregar() {
    cadastro.recarregar()
    compras.recarregar()
  }

  return {
    clientes,
    temDados,
    carregando: buscando && !temDados && !erro,
    atualizando: buscando && temDados,
    erro,
    recarregar,
  }
}
