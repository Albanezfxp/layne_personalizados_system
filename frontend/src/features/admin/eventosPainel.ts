import { useEffect } from 'react'
import { urlDaApi } from '../../lib/api'
import { atualizarTelasAbertas, CHAVES } from './cacheDados'
import { buscarNoPainel } from './loteDashboard'

/*
 * O painel não consulta a API de tempos em tempos: mantém uma conexão aberta com
 * `GET /dashboard/eventos` (SSE) e só busca quando o servidor avisa que houve venda ou
 * mudança de status. As buscas feitas por um aviso saem juntas, num lote só.
 */

/** `venda`: pagamento confirmado. `fila`: status mudou. `tudo`: pode ter perdido avisos. */
type Motivo = 'venda' | 'fila' | 'tudo'

/** Sem conexão, e ao voltar para a aba, os dados com mais que isto são buscados de novo. */
const VALIDADE_MS = 5 * 60_000
/** O servidor manda um ping a cada 25s: sem nada por este tempo, a conexão morreu calada. */
const SILENCIO_MAXIMO_MS = 70_000
const CONFERENCIA_MS = 30_000
const ESPERA_INICIAL_MS = 5_000
const ESPERA_MAXIMA_MS = 60_000

/** Identifica esta aba nas mudanças que ela pede, para ignorar o aviso que volta delas. */
export const ORIGEM_DESTA_ABA = Math.random().toString(36).slice(2)

const ouvintes = new Set<() => void>()

/** A mudança partiu daqui: quem a pediu já atualiza a própria tela. */
function veioDestaAba(evento: MessageEvent<string>) {
  return (JSON.parse(evento.data) as { origem?: string }).origem === ORIGEM_DESTA_ABA
}

/** Para o que fica fora do cacheDados (sino, aviso da fila e contadores do menu). */
export function aoAtualizarPainel(ouvinte: () => void) {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

function atualizarPainel(motivo: Motivo) {
  // Tudo é pedido nesta mesma rodada, para o loteDashboard juntar numa requisição.
  // Uma venda nova não muda a ficha de um pedido que já existia.
  atualizarTelasAbertas((chave) => motivo !== 'venda' || !CHAVES.ehPedido(chave))
  ouvintes.forEach((ouvinte) => ouvinte())
}

function conectar() {
  let fonte: EventSource
  let esperaReconexao: number | undefined
  let tentativas = 0
  /** A primeira conexão não busca nada: a tela acabou de pedir os dados. */
  let atualizarAoConectar = false
  /** Há o que buscar quando a aba voltar a ficar visível. */
  let pendente = document.hidden
  let ultimaBusca = Date.now()
  let ultimoSinal = Date.now()

  const atualizar = (motivo: Motivo) => {
    if (document.hidden) {
      pendente = true
      return
    }
    pendente = false
    ultimaBusca = Date.now()
    atualizarPainel(motivo)
  }

  const sinal = () => {
    ultimoSinal = Date.now()
  }

  const abrir = () => {
    window.clearTimeout(esperaReconexao)
    esperaReconexao = undefined
    sinal()
    fonte = new EventSource(urlDaApi('/dashboard/eventos'), { withCredentials: true })
    fonte.addEventListener('open', () => {
      sinal()
      tentativas = 0
      if (atualizarAoConectar) atualizar('tudo')
      atualizarAoConectar = false
    })
    fonte.addEventListener('ping', sinal)
    for (const tipo of ['venda', 'fila'] as const) {
      fonte.addEventListener(tipo, (evento) => {
        sinal()
        if (!veioDestaAba(evento)) atualizar(tipo)
      })
    }
    fonte.addEventListener('error', () => {
      atualizarAoConectar = true
      // Queda de rede: o próprio EventSource tenta de novo.
      if (fonte.readyState !== EventSource.CLOSED) return
      // Resposta de erro (sessão vencida, servidor reiniciando): ele desiste. Uma consulta
      // comum leva ao login se for 401; senão, a conexão é reaberta mais tarde.
      buscarNoPainel('contadores-menu').catch(() => undefined)
      const espera = Math.min(ESPERA_INICIAL_MS * 2 ** tentativas++, ESPERA_MAXIMA_MS)
      esperaReconexao = window.setTimeout(abrir, espera)
    })
  }

  const conferir = () => {
    if (fonte.readyState === EventSource.OPEN) {
      if (Date.now() - ultimoSinal <= SILENCIO_MAXIMO_MS) return
      fonte.close()
      atualizarAoConectar = true
      abrir()
    } else if (!document.hidden && Date.now() - ultimaBusca >= VALIDADE_MS) {
      atualizar('tudo')
    }
  }

  const aoMudarVisibilidade = () => {
    if (document.hidden) return
    if (pendente || Date.now() - ultimaBusca >= VALIDADE_MS) atualizar('tudo')
  }

  abrir()
  const conferencia = window.setInterval(conferir, CONFERENCIA_MS)
  document.addEventListener('visibilitychange', aoMudarVisibilidade)

  return () => {
    window.clearInterval(conferencia)
    window.clearTimeout(esperaReconexao)
    document.removeEventListener('visibilitychange', aoMudarVisibilidade)
    fonte.close()
  }
}

/** Mantém a conexão de avisos enquanto o painel está aberto. Usar uma vez, no layout. */
export function useEventosPainel() {
  useEffect(() => conectar(), [])
}
