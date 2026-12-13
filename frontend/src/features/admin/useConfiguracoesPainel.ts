import { useCallback } from 'react'
import { api } from '../../lib/api'
import { aplicarConfiguracoesPublicas } from '../configuracoes/configuracoesPublicas'
import type { Configuracoes } from '../configuracoes/tipos'
import { atualizarCache, CHAVES, descartarRespostasPendentes } from './cacheDados'
import { useDadosEmCache } from './useDadosEmCache'

/** Campos que a tela envia: tudo opcional, só o que mudou vai para a API. */
export type AlteracoesConfiguracoes = Partial<Omit<Configuracoes, 'whatsapp' | 'replyToEmail' | 'pickupAddress' | 'pickupHours' | 'pausedMessage'>> & {
  /** Texto vazio limpa o campo. */
  whatsapp?: string
  replyToEmail?: string
  pickupAddress?: string
  pickupHours?: string
  pausedMessage?: string
}

/** Configurações da loja (`GET /settings`) e o salvamento (`PATCH /settings`). */
export function useConfiguracoesPainel() {
  const consulta = useDadosEmCache(CHAVES.configuracoes, () => api<Configuracoes>('/settings'))

  const salvar = useCallback(async (alteracoes: AlteracoesConfiguracoes): Promise<Configuracoes> => {
    const salvo = await api<Configuracoes>('/settings', { method: 'PATCH', body: JSON.stringify(alteracoes) })
    descartarRespostasPendentes()
    atualizarCache<Configuracoes>(CHAVES.configuracoes, () => salvo)
    // A loja aberta no mesmo navegador já mostra o que foi salvo.
    aplicarConfiguracoesPublicas(salvo)
    return salvo
  }, [])

  return { ...consulta, salvar }
}
