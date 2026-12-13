import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { aoAtualizarPainel } from './eventosPainel'
import { buscarNoPainel } from './loteDashboard'
import { NovidadesFilaContext } from './NovidadesFilaContext'

const CHAVE_VISTOS = 'layne:fila-vistos'
/** Bem acima do tamanho esperado da fila: só evita que a lista cresça para sempre. */
const MAXIMO_VISTOS = 1000

function carregarVistos(): string[] | null {
  try {
    const salvo: unknown = JSON.parse(localStorage.getItem(CHAVE_VISTOS) ?? 'null')
    return Array.isArray(salvo) ? salvo.filter((id) => typeof id === 'string') : null
  } catch {
    return null
  }
}

/**
 * Avisa quando um pedido entra na fila de produção: busca a fila (pelo lote do painel)
 * ao abrir o painel e quando chega um aviso do servidor (eventosPainel.ts). No primeiro
 * acesso do aparelho, o que já está na fila conta como visto. Se a API falhar, o aviso fica como estava.
 */
export function NovidadesFilaProvider({ children }: { children: ReactNode }) {
  const [naFila, setNaFila] = useState<string[]>([])
  const [idsVistos, setIdsVistos] = useState(carregarVistos)

  useEffect(() => {
    let ativo = true
    let ultima = 0
    const buscar = () => {
      const esta = ++ultima
      buscarNoPainel('fila-producao')
        .then((pedidos) => {
          // Dois avisos seguidos: só vale a resposta do mais recente.
          if (!ativo || esta !== ultima) return
          const ids = pedidos.map((p) => p.id)
          setNaFila(ids)
          setIdsVistos((atuais) => atuais ?? ids)
        })
        .catch(() => undefined)
    }
    // Aberto numa aba escondida: a busca fica para quando ela aparecer.
    if (!document.hidden) buscar()
    const parar = aoAtualizarPainel(buscar)
    return () => {
      ativo = false
      parar()
    }
  }, [])

  const marcarComoVistos = useCallback((ids: string[]) => {
    setIdsVistos((atuais) => {
      if (atuais && ids.every((id) => atuais.includes(id))) return atuais
      return [...new Set([...(atuais ?? []), ...ids])].slice(-MAXIMO_VISTOS)
    })
  }, [])

  useEffect(() => {
    if (!idsVistos) return
    try {
      localStorage.setItem(CHAVE_VISTOS, JSON.stringify(idsVistos))
    } catch {
      // armazenamento bloqueado: o "visto" vale só até fechar a aba
    }
  }, [idsVistos])

  const valor = useMemo(() => {
    const vistos = idsVistos && new Set(idsVistos)
    return {
      novos: vistos ? naFila.filter((id) => !vistos.has(id)).length : 0,
      vistos,
      marcarComoVistos,
    }
  }, [naFila, idsVistos, marcarComoVistos])

  return <NovidadesFilaContext.Provider value={valor}>{children}</NovidadesFilaContext.Provider>
}
