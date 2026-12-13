import type { Categoria, CategoriaId, Destaque, Produto } from '../../types/produto'
import { catalogoAtual } from './catalogoVivo'
import { TODAS_CATEGORIAS } from './mock/produtos'

/** Categoria pelo catálogo da loja (banco) e, se faltar, pela lista fixa. */
export function categoriaDe(id: CategoriaId): Categoria {
  return (
    catalogoAtual().categorias.find((c) => c.id === id) ??
    TODAS_CATEGORIAS.find((c) => c.id === id) ?? { id, nome: id, acento: 'neutro' }
  )
}

export function nomeCompleto(produto: Produto): string {
  return produto.capacidade ? `${produto.nome} ${produto.capacidade}` : produto.nome
}

export const ROTULO_DESTAQUE: Record<Destaque, string> = {
  'mais-vendido': 'Mais vendido',
  novo: 'Novo',
}

export function rotuloQuantidade(total: number): string {
  if (total === 0) return 'Nenhum produto'
  return total === 1 ? '1 produto' : `${total} produtos`
}

export interface OpcaoFaixaPreco {
  id: string
  rotulo: string
  min: number | null
  max: number | null
}

export const FAIXAS_PRECO: OpcaoFaixaPreco[] = [
  { id: 'qualquer', rotulo: 'Qualquer preço', min: null, max: null },
  { id: 'ate-30', rotulo: 'Até R$ 30', min: null, max: 3000 },
  { id: '30-60', rotulo: 'De R$ 30 a R$ 60', min: 3000, max: 6000 },
  { id: 'acima-60', rotulo: 'Acima de R$ 60', min: 6000, max: null },
]
