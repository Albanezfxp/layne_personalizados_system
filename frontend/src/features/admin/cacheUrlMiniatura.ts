import type { UrlArte } from './baixarArte'
import type { PedidoFila } from './tipos'

/*
 * Uma URL assinada por arte, para exibir miniaturas. Enquanto ela vale, todos recebem a mesma:
 * trocar a URL faria o navegador baixar a imagem de novo. O backend também repete a assinatura
 * do preview por 10 min, então a imagem segue no cache do navegador depois de recarregar a página.
 * O download da arte não passa por aqui: pede sempre uma URL nova (baixarArte.ts).
 */

/** Maior validade de uma URL de preview: EXPIRACAO_PREVIEW_SEGUNDOS, em storage.constants.ts (backend). */
const VALIDADE_MAXIMA_S = 15 * 60
/** Validade que dá para presumir quando o servidor não informa quanto resta. */
const VALIDADE_MINIMA_S = 5 * 60
/** Folga para nunca entregar uma URL prestes a vencer. */
const MARGEM_MS = 30 * 1000

/** Guarda a promessa, então pedidos simultâneos fazem uma chamada só. */
const cache = new Map<string, { promessa: Promise<string>; venceEm: number }>()

function valida(arteId: string) {
  const guardada = cache.get(arteId)
  return guardada && Date.now() < guardada.venceEm ? guardada : undefined
}

/** Até quando (no relógio do aparelho) guardar uma URL que ainda vale `segundos`. */
const vencimento = (segundos: number) => Date.now() + Math.min(segundos, VALIDADE_MAXIMA_S) * 1000 - MARGEM_MS

/**
 * Aproveita as URLs que vieram na fila do painel. Chamar assim que a resposta chega.
 * Não troca uma URL que ainda vale.
 */
export function guardarUrlsDaFila(pedidos: PedidoFila[] | undefined) {
  for (const { previewId, previewUrl, previewExpiraEm, previewValidaPorSegundos } of pedidos ?? []) {
    if (!previewId || !previewUrl || !previewExpiraEm || valida(previewId)) continue
    // Sem os segundos (backend anterior), usa a data, com teto contra o relógio do aparelho atrasado.
    const segundos =
      previewValidaPorSegundos ?? Math.min((Date.parse(previewExpiraEm) - Date.now()) / 1000, VALIDADE_MINIMA_S)
    const venceEm = vencimento(segundos)
    // Vencida (ou data ilegível): fica de fora e é pedida sob demanda.
    if (!(venceEm > Date.now())) continue
    cache.set(previewId, { promessa: Promise.resolve(previewUrl), venceEm })
  }
}

/** Esquece as URLs guardadas: elas não passam de uma sessão para outra. */
export function limparUrlsMiniatura() {
  cache.clear()
}

/** A URL guardada da arte; sem uma válida, busca com `buscar` e guarda. */
export function urlMiniatura(arteId: string, buscar: (arteId: string) => Promise<UrlArte>): Promise<string> {
  const guardada = valida(arteId)
  if (guardada) return guardada.promessa

  const resposta = buscar(arteId)
  // Validade provisória, até a resposta dizer quanto a URL vale.
  const entrada = { promessa: resposta.then((r) => r.url), venceEm: vencimento(VALIDADE_MINIMA_S) }
  cache.set(arteId, entrada)
  entrada.promessa.catch(() => {
    // Erro não fica no cache: a próxima exibição tenta de novo.
    if (cache.get(arteId) === entrada) cache.delete(arteId)
  })
  void resposta.then(
    ({ validaPorSegundos }) => {
      if (validaPorSegundos !== undefined) entrada.venceEm = vencimento(validaPorSegundos)
    },
    () => undefined,
  )
  return entrada.promessa
}
