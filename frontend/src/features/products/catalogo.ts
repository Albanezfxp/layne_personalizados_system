import type { Categoria, CategoriaId, CorProduto, Destaque, Produto } from '../../types/produto'
import { CATEGORIAS, PRODUTOS } from './mock/produtos'

const CATEGORIA_POR_ID = new Map<CategoriaId, Categoria>(CATEGORIAS.map((c) => [c.id, c]))

export function categoriaDe(id: CategoriaId): Categoria {
  return CATEGORIA_POR_ID.get(id) ?? { id, nome: id, acento: 'neutro' }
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

export function rotuloCores(total: number): string {
  return total === 1 ? '1 cor' : `${total} cores`
}

/** Cores que existem em algum produto, na ordem em que aparecem. */
export const CORES_DISPONIVEIS: CorProduto[] = Array.from(
  new Map(PRODUTOS.flatMap((p) => p.cores).map((cor) => [cor.id, cor])).values(),
)

const precos = PRODUTOS.map((p) => p.precoCentavos)

/** Limites do controle de preço, arredondados para R$ 5. */
export const LIMITES_PRECO = {
  min: Math.floor(Math.min(...precos) / 500) * 500,
  max: Math.ceil(Math.max(...precos) / 500) * 500,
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
