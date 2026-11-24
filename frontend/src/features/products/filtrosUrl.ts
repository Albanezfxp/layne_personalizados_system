import type { CategoriaId } from '../../types/produto'
import { CORES_DISPONIVEIS } from './catalogo'
import { CATEGORIAS } from './mock/produtos'
import type { Filtros } from './useCatalogo'

/*
 * Busca, categoria e cores ficam na URL (?q=caneca&categoria=copos&cor=rosa,azul):
 * dá para compartilhar o link filtrado, recarregar sem perder o filtro e indexar categorias.
 */

const CHAVES = { busca: 'q', categoria: 'categoria', cores: 'cor' } as const

const CATEGORIAS_VALIDAS = new Set<string>(CATEGORIAS.map((c) => c.id))
const CORES_VALIDAS = new Set(CORES_DISPONIVEIS.map((c) => c.id))

export function lerFiltrosDaUrl(params: URLSearchParams): Partial<Filtros> {
  const filtros: Partial<Filtros> = {}
  const busca = params.get(CHAVES.busca)?.slice(0, 80)
  if (busca) filtros.busca = busca
  const categoria = params.get(CHAVES.categoria)
  if (categoria && CATEGORIAS_VALIDAS.has(categoria)) filtros.categoria = categoria as CategoriaId
  const cores = (params.get(CHAVES.cores) ?? '').split(',').filter((id) => CORES_VALIDAS.has(id))
  if (cores.length > 0) filtros.cores = cores
  return filtros
}

/** Escreve os filtros na URL preservando parâmetros que não são nossos (ex.: utm_*). */
export function filtrosNaUrl(
  atual: URLSearchParams,
  filtros: Pick<Filtros, 'busca' | 'categoria' | 'cores'>,
): URLSearchParams {
  const proximo = new URLSearchParams(atual)
  const definir = (chave: string, valor: string) => (valor ? proximo.set(chave, valor) : proximo.delete(chave))
  definir(CHAVES.busca, filtros.busca.trim())
  definir(CHAVES.categoria, filtros.categoria ?? '')
  definir(CHAVES.cores, filtros.cores.join(','))
  return proximo
}
