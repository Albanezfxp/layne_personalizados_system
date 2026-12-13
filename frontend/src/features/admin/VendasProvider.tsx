import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { aoAtualizarPainel } from './eventosPainel'
import { buscarNoPainel } from './loteDashboard'
import type { VendaRecente } from './tipos'
import { VendasContext } from './VendasContext'

const CHAVE_LIDAS = 'layne:vendas-lidas'
/** Bem acima do que a API devolve (20): só evita que a lista cresça para sempre. */
const MAXIMO_LIDAS = 200

function carregarLidas(): string[] {
  try {
    const salvo: unknown = JSON.parse(localStorage.getItem(CHAVE_LIDAS) ?? '[]')
    return Array.isArray(salvo) ? salvo.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

/**
 * Vendas avisadas no sino (parte `vendas-recentes` do lote), buscadas ao abrir o
 * painel e quando chega um aviso do servidor (eventosPainel.ts). Fica no layout para
 * não recomeçar a cada troca de tela. O "lido" é guardado por aparelho.
 * Se a API falhar, o sino mantém o que já tinha.
 */
export function VendasProvider({ children }: { children: ReactNode }) {
  const [vendas, setVendas] = useState<VendaRecente[]>([])
  const [idsLidos, setIdsLidos] = useState(carregarLidas)

  useEffect(() => {
    let ativo = true
    let ultima = 0
    const buscar = () => {
      const esta = ++ultima
      buscarNoPainel('vendas-recentes')
        // Dois avisos seguidos: só vale a resposta do mais recente.
        .then((dados) => ativo && esta === ultima && setVendas(dados))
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

  const marcarComoLidas = useCallback((ids: string[]) => {
    setIdsLidos((atuais) => [...new Set([...atuais, ...ids])].slice(-MAXIMO_LIDAS))
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_LIDAS, JSON.stringify(idsLidos))
    } catch {
      // armazenamento bloqueado: o "lido" vale só até fechar a aba
    }
  }, [idsLidos])

  const valor = useMemo(
    () => ({ vendas, lidas: new Set(idsLidos), marcarComoLidas }),
    [vendas, idsLidos, marcarComoLidas],
  )

  return <VendasContext.Provider value={valor}>{children}</VendasContext.Provider>
}
