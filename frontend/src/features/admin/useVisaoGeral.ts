import { useEffect, useState } from 'react'
import { CHAVES } from './cacheDados'
import { aoAtualizarPainel } from './eventosPainel'
import { buscarNoPainel } from './loteDashboard'
import type { ContadoresMenu, FiltroPeriodo, VisaoGeral } from './tipos'
import { useDadosEmCache } from './useDadosEmCache'

export interface EstadoVisaoGeral {
  /** Do período escolhido (guardado ou novo); sem eles, os últimos que estavam na tela. */
  dados: VisaoGeral | null
  /** Há uma busca em andamento, com ou sem dados na tela. */
  carregando: boolean
  erro: boolean
  recarregar: () => void
}

/** Dados da Visão geral (parte `visao-geral` do lote do painel). */
export function useVisaoGeral(filtro: FiltroPeriodo): EstadoVisaoGeral {
  const { dados, buscando, erro, recarregar } = useDadosEmCache(CHAVES.visaoGeral(filtro), () =>
    buscarNoPainel('visao-geral', filtro),
  )
  // Período ainda sem dados: os anteriores ficam na tela enquanto ele carrega.
  const [ultimos, setUltimos] = useState<VisaoGeral | null>(null)
  if (dados && dados !== ultimos) setUltimos(dados)

  return { dados: dados ?? ultimos, carregando: buscando, erro, recarregar }
}

const CONTADORES_ZERADOS: ContadoresMenu = {
  producao: 0,
  estoque: 0,
}

/**
 * Números das bolinhas do menu lateral (parte `contadores-menu` do lote do painel).
 * Busca ao abrir o painel e quando chega um aviso do servidor (eventosPainel.ts).
 * Se a API falhar, o menu só fica sem bolinhas.
 */
export function useContadoresMenu(): ContadoresMenu {
  const [contadores, setContadores] = useState<ContadoresMenu>(CONTADORES_ZERADOS)

  useEffect(() => {
    let ativo = true
    let ultima = 0
    const buscar = () => {
      const esta = ++ultima
      buscarNoPainel('contadores-menu')
        .then((dados) => ativo && esta === ultima && setContadores(dados))
        .catch(() => undefined)
    }
    buscar()
    const parar = aoAtualizarPainel(buscar)
    return () => {
      ativo = false
      parar()
    }
  }, [])

  return contadores
}
