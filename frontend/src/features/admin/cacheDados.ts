import { limparUrlsMiniatura } from './cacheUrlMiniatura'
import { chaveDoFiltro } from './filtroPeriodo'
import type { FiltroPeriodo } from './tipos'

/*
 * Últimas respostas do painel, para a tela reabrir já com elas enquanto busca as novas
 * (useDadosEmCache.ts). São dados de clientes: ficam só na memória, nunca no aparelho,
 * e são apagados quando a sessão começa ou acaba (limparDadosDoPainel).
 */

/** Todas as chaves da Visão geral (um atalho ou um período livre) começam assim. */
export const PREFIXO_VISAO_GERAL = 'visao-geral:'

export const CHAVES = {
  visaoGeral: (filtro: FiltroPeriodo) => `${PREFIXO_VISAO_GERAL}${chaveDoFiltro(filtro)}`,
  fila: 'fila-producao',
  pedidos: 'pedidos',
  produtos: 'produtos-painel',
  clientes: 'clientes-painel',
  configuracoes: 'configuracoes-painel',
  frete: 'frete-painel',
  pedido: (id: string) => `pedido:${id}`,
  /** Chave de uma ficha (`pedido:<id>`). */
  ehPedido: (chave: string) => chave.startsWith('pedido:'),
}

/** `ordem` é a do pedido à API que trouxe o valor: resposta de um pedido anterior não o troca. */
const entradas = new Map<string, { valor: unknown; ordem: number }>()
const assinantes = new Set<() => void>()
export interface Observador {
  /** Busca de novo mostrando o indicador de atualização. */
  recarregar: () => void
  /** Busca de novo sem mexer na tela até a resposta chegar. */
  emSegundoPlano: () => void
}

/** Telas abertas em cada chave, para buscarem de novo quando ela é invalidada. */
const observadores = new Map<string, Set<Observador>>()
let ordem = 0
/** Pedidos à API feitos até esta ordem são anteriores à última alteração: não valem mais. */
let corte = 0
let sessao = 0

const avisar = () => assinantes.forEach((assinante) => assinante())

export function assinarCache(assinante: () => void) {
  assinantes.add(assinante)
  return () => {
    assinantes.delete(assinante)
  }
}

export function observarInvalidacao(chave: string, observador: Observador) {
  const daChave = observadores.get(chave) ?? new Set()
  observadores.set(chave, daChave.add(observador))
  return () => {
    daChave.delete(observador)
  }
}

export function lerCache<T>(chave: string) {
  return entradas.get(chave)?.valor as T | undefined
}

/** Muda a cada login, logout ou expiração: o que foi pedido antes não pode ser guardado. */
export function sessaoDoCache() {
  return sessao
}

/**
 * Busca e guarda. `repetir`: houve uma alteração enquanto a resposta vinha, então ela pode
 * trazer o estado antigo e foi descartada. `encerrada`: a sessão mudou no meio do caminho.
 */
export async function revalidar(chave: string, buscar: () => Promise<unknown>) {
  const daSessao = sessao
  const minhaOrdem = ++ordem
  const valor = await buscar()
  if (daSessao !== sessao) return 'encerrada'
  if (minhaOrdem <= corte) return 'repetir'
  if (minhaOrdem > (entradas.get(chave)?.ordem ?? 0)) {
    entradas.set(chave, { valor, ordem: minhaOrdem })
    avisar()
  }
  return 'guardada'
}

/** Chamar quando a API responde a uma alteração, antes de `atualizarCache` e `invalidar`. */
export function descartarRespostasPendentes() {
  corte = ++ordem
}

/** Aplica no que está guardado uma alteração já confirmada pela API. */
export function atualizarCache<T>(chave: string, mudar: (valor: T) => T) {
  const entrada = entradas.get(chave)
  if (!entrada) return
  entradas.set(chave, { valor: mudar(entrada.valor as T), ordem: ++ordem })
  avisar()
}

/** `atualizarCache` em todas as chaves guardadas que começam com `prefixo`. */
export function atualizarComPrefixo<T>(prefixo: string, mudar: (valor: T) => T) {
  for (const chave of [...entradas.keys()]) {
    if (chave.startsWith(prefixo)) atualizarCache(chave, mudar)
  }
}

/** O guardado ficou velho: a tela aberta nele busca de novo; sem tela aberta, é apagado. */
export function invalidar(chave: string) {
  const daChave = observadores.get(chave)
  if (daChave?.size) {
    daChave.forEach((observador) => observador.recarregar())
  } else if (entradas.delete(chave)) {
    avisar()
  }
}

/** `invalidar` em todas as chaves que começam com `prefixo` (guardadas ou com tela aberta). */
export function invalidarComPrefixo(prefixo: string) {
  const chaves = new Set([...entradas.keys(), ...observadores.keys()])
  chaves.forEach((chave) => chave.startsWith(prefixo) && invalidar(chave))
}

/**
 * Mudança vinda de fora (venda, outro aparelho): as telas abertas nas chaves afetadas
 * buscam em segundo plano. O que está guardado das fechadas fica, e elas já buscam ao abrir.
 */
export function atualizarTelasAbertas(afetada: (chave: string) => boolean) {
  observadores.forEach((daChave, chave) => {
    if (afetada(chave)) daChave.forEach((observador) => observador.emSegundoPlano())
  })
}

/** Apaga tudo o que o painel guardou na memória, inclusive as URLs das miniaturas. */
export function limparDadosDoPainel() {
  sessao++
  entradas.clear()
  limparUrlsMiniatura()
}
