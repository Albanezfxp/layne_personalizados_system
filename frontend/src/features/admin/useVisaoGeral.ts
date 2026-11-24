import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api } from '../../lib/api'
import type { ContadoresMenu, Periodo, VisaoGeral } from './tipos'

interface Resposta {
  /** Período a que `dados`/`erro` se referem. */
  periodo?: Periodo
  dados: VisaoGeral | null
  erro: boolean
}

export interface EstadoVisaoGeral {
  /** Última resposta boa. Fica na tela enquanto o novo período carrega. */
  dados: VisaoGeral | null
  carregando: boolean
  erro: boolean
  recarregar: () => void
}

/** Dados da Visão geral: `GET /dashboard/visao-geral?periodo=`. */
export function useVisaoGeral(periodo: Periodo): EstadoVisaoGeral {
  const [resposta, setResposta] = useState<Resposta>({
    dados: null,
    erro: false,
  })
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    api<VisaoGeral>(`/dashboard/visao-geral?periodo=${periodo}`)
      .then((dados) => ativo && setResposta({ periodo, dados, erro: false }))
      .catch(
        () =>
          ativo &&
          setResposta((anterior) => ({
            periodo,
            dados: anterior.dados,
            erro: true,
          })),
      )
    return () => {
      ativo = false
    }
  }, [periodo, tentativa])

  const atualizado = resposta.periodo === periodo
  const recarregar = useCallback(() => {
    setResposta((anterior) => ({ ...anterior, periodo: undefined }))
    setTentativa((n) => n + 1)
  }, [])

  return {
    dados: resposta.dados,
    carregando: !atualizado,
    erro: atualizado && resposta.erro,
    recarregar,
  }
}

const CONTADORES_ZERADOS: ContadoresMenu = {
  producao: 0,
  estoque: 0,
}

/**
 * Números das bolinhas do menu lateral: `GET /dashboard/contadores-menu`.
 * Busca de novo a cada troca de tela, para refletir o que acabou de mudar.
 * Se a API falhar, o menu só fica sem bolinhas.
 */
export function useContadoresMenu(): ContadoresMenu {
  const { pathname } = useLocation()
  const [contadores, setContadores] = useState<ContadoresMenu>(CONTADORES_ZERADOS)

  useEffect(() => {
    let ativo = true
    api<ContadoresMenu>('/dashboard/contadores-menu')
      .then((dados) => ativo && setContadores(dados))
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [pathname])

  return contadores
}
