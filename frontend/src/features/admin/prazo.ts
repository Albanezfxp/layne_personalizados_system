/** Data de hoje no fuso da loja, em aaaa-mm-dd (en-CA formata assim). */
const HOJE_LOJA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })

export type TomPrazo = 'atrasado' | 'hoje' | 'normal' | 'sem'

export interface SituacaoPrazo {
  rotulo: string
  tom: TomPrazo
}

/** "2026-11-22" vira "22/11 · atrasado", "Hoje" ou "26/11", comparando com hoje em São Paulo. */
export function situacaoPrazo(iso: string | null, agora = new Date()): SituacaoPrazo {
  if (!iso) return { rotulo: 'Sem prazo', tom: 'sem' }
  const hoje = HOJE_LOJA.format(agora)
  const [, mes, dia] = iso.split('-')
  const diaMes = `${dia}/${mes}`
  if (iso < hoje) return { rotulo: `${diaMes} · atrasado`, tom: 'atrasado' }
  if (iso === hoje) return { rotulo: 'Hoje', tom: 'hoje' }
  return { rotulo: diaMes, tom: 'normal' }
}
