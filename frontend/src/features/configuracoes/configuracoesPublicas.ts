import { useSyncExternalStore } from 'react'
import { api } from '../../lib/api'
import { formatarTelefoneBr, linkWhatsapp, WHATSAPP_SUPORTE } from '../../lib/whatsapp'
import type { ConfiguracoesPublicas } from './tipos'

/**
 * Valores de antes de a loja salvar qualquer configuração (e enquanto a API não respondeu).
 * Mantêm o site como sempre foi, então ele nunca fica "sem rodapé" por demora ou falha.
 */
export const PADRAO_PUBLICAS: ConfiguracoesPublicas = {
  storeName: 'Layne Personalizados',
  whatsapp: null,
  pickupAddress: null,
  pickupHours: null,
  footerPhrase: 'Pedidos só pelo site · Envio ou retirada',
  allowPickup: true,
  allowDelivery: true,
  ordersPaused: false,
  pausedMessage: null,
  maxArtSizeMb: 60,
  acceptedArtTypes: ['png', 'jpg', 'webp', 'svg', 'pdf'],
}

let atual: ConfiguracoesPublicas = PADRAO_PUBLICAS
let emAndamento: Promise<void> | undefined
const assinantes = new Set<() => void>()

function definir(valor: ConfiguracoesPublicas) {
  atual = valor
  assinantes.forEach((a) => a())
}

/** Busca uma vez por carregamento da página; falha em silêncio e segue com o que já há. */
export function carregarConfiguracoesPublicas(forcar = false): Promise<void> {
  if (emAndamento && !forcar) return emAndamento
  emAndamento = api<ConfiguracoesPublicas>('/settings/public').then(
    (valor) => definir({ ...PADRAO_PUBLICAS, ...valor }),
    () => {
      emAndamento = undefined // tenta de novo na próxima tela que pedir
    },
  )
  return emAndamento
}

/** Chamado pelo painel depois de salvar: a loja aberta no mesmo navegador já mostra o novo. */
export function aplicarConfiguracoesPublicas(valor: ConfiguracoesPublicas) {
  definir({ ...PADRAO_PUBLICAS, ...valor })
}

const assinar = (aviso: () => void) => {
  assinantes.add(aviso)
  void carregarConfiguracoesPublicas()
  return () => {
    assinantes.delete(aviso)
  }
}

/** Configurações que a loja pública mostra. Em branco, valem os padrões. */
export function useConfiguracoesPublicas(): ConfiguracoesPublicas {
  return useSyncExternalStore(
    assinar,
    () => atual,
    () => PADRAO_PUBLICAS,
  )
}

/** WhatsApp de suporte: o da loja, ou o padrão do sistema enquanto o campo estiver em branco. */
export function useWhatsappSuporte() {
  const { whatsapp } = useConfiguracoesPublicas()
  const numero = whatsapp ?? WHATSAPP_SUPORTE
  return {
    numero,
    formatado: formatarTelefoneBr(numero),
    link: (mensagem?: string) => linkWhatsapp(mensagem, numero),
  }
}
