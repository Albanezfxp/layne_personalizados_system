export type CategoriaId =
  | 'canecas'
  | 'xicaras'
  | 'copos'
  | 'tacas'
  | 'squeezes'
  | 'embalagens'
  | 'carregadores'
  | 'capinhas'

/** Acento usado na tag da categoria (Regra do Pingo: uso pontual). */
export type AcentoCategoria = 'azul' | 'verde' | 'roxo' | 'amarelo' | 'neutro'

export interface Categoria {
  id: CategoriaId
  nome: string
  acento: AcentoCategoria
}

/** Silhueta usada no placeholder SVG enquanto não há fotos reais dos produtos. */
export type TipoArte =
  | 'caneca'
  | 'caneca-chope'
  | 'xicara'
  | 'xicara-cha'
  | 'copo-long'
  | 'copo-termico'
  | 'copo-twister'
  | 'taca'
  | 'squeeze'
  | 'garrafa'
  | 'caixa'
  | 'carregador'
  | 'carregador-inducao'
  | 'capinha'

export interface CorProduto {
  id: string
  nome: string
  hex: string
  translucida?: boolean
}

/** Escolha obrigatória além da cor, ex.: modelo do celular da capinha ou cabo do carregador. */
export interface VariacaoProduto {
  nome: string
  opcoes: string[]
}

/**
 * Foto real do produto (itens prontos). Recomendado: quadrada, 1200 × 1200 px, fundo claro.
 * Com `cor`, a foto só aparece quando essa cor está escolhida; sem `cor`, vale para todas.
 */
export interface FotoProduto {
  src: string
  alt: string
  cor?: string
}

export type Destaque = 'mais-vendido' | 'novo'

export interface Produto {
  id: string
  sku: string
  nome: string
  capacidade?: string
  categoria: CategoriaId
  /** Preço em centavos para evitar erro de ponto flutuante. */
  precoCentavos: number
  descricao: string
  cores: CorProduto[]
  arte: TipoArte
  personalizavel: boolean
  areaImpressao?: string
  destaque?: Destaque
  variacao?: VariacaoProduto
  /** Fotos reais, na ordem da galeria (a primeira é a capa do card). */
  fotos?: FotoProduto[]
}
