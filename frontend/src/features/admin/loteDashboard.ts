import { api } from '../../lib/api'
import { sessaoDoCache } from './cacheDados'
import { guardarUrlsDaFila } from './cacheUrlMiniatura'
import type { ContadoresMenu, PedidoFila, Periodo, VendaRecente, VisaoGeral } from './tipos'

/*
 * Junta as consultas do painel numa só chamada a `GET /dashboard/lote`.
 * Tudo que for pedido no mesmo instante (abertura do painel, troca de tela, polling)
 * vai junto, e partes repetidas são pedidas uma vez só. Aqui não há cache de dados:
 * depois que a requisição sai, o próximo pedido busca dados novos (quem guarda o que a
 * tela reabre é o cacheDados.ts).
 */

interface Partes {
  'visao-geral': VisaoGeral
  'vendas-recentes': VendaRecente[]
  'fila-producao': PedidoFila[]
  'contadores-menu': ContadoresMenu
}

/** Espelha `LoteDashboard` do backend. */
interface RespostaLote {
  visaoGeral?: VisaoGeral
  vendasRecentes?: VendaRecente[]
  filaProducao?: PedidoFila[]
  contadoresMenu?: ContadoresMenu
}

const CAMPOS = {
  'visao-geral': 'visaoGeral',
  'vendas-recentes': 'vendasRecentes',
  'fila-producao': 'filaProducao',
  'contadores-menu': 'contadoresMenu',
} as const satisfies Record<keyof Partes, keyof RespostaLote>

interface Lote {
  partes: Set<keyof Partes>
  periodo?: Periodo
  resposta: Promise<RespostaLote>
}

/** Lote que ainda está juntando pedidos. */
let aberto: Lote | null = null

function abrirLote(): Lote {
  const lote: Lote = {
    partes: new Set(),
    // O timer só dispara depois que todos os efeitos desta rodada já pediram suas partes.
    resposta: new Promise<void>((resolver) => setTimeout(resolver)).then(async () => {
      if (aberto === lote) aberto = null
      const query = new URLSearchParams({ incluir: [...lote.partes].sort().join(',') })
      if (lote.periodo) query.set('periodo', lote.periodo)
      const sessao = sessaoDoCache()
      const dados = await api<RespostaLote>(`/dashboard/lote?${query}`)
      // Guarda na chegada: a validade das URLs conta a partir daqui.
      // Resposta de uma sessão encerrada não devolve nada ao cache já limpo.
      if (sessao === sessaoDoCache()) {
        guardarUrlsDaFila(dados.visaoGeral?.fila)
        guardarUrlsDaFila(dados.filaProducao)
      }
      return dados
    }),
  }
  return lote
}

export function buscarNoPainel(parte: 'visao-geral', periodo: Periodo): Promise<VisaoGeral>
export function buscarNoPainel<P extends Exclude<keyof Partes, 'visao-geral'>>(
  parte: P,
): Promise<Partes[P]>
export async function buscarNoPainel(parte: keyof Partes, periodo?: Periodo) {
  // Dois períodos diferentes não cabem na mesma requisição.
  if (!aberto || (periodo && aberto.periodo && aberto.periodo !== periodo)) aberto = abrirLote()
  const lote = aberto
  lote.partes.add(parte)
  if (periodo) lote.periodo = periodo

  const dados = (await lote.resposta)[CAMPOS[parte]]
  if (dados === undefined) throw new Error(`O lote do painel veio sem "${parte}".`)
  return dados
}
