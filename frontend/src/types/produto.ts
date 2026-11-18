export type CategoriaId = 'canecas' | 'xicaras' | 'copos' | 'tacas' | 'squeezes' | 'embalagens'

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

export interface CorProduto {
  id: string
  nome: string
  hex: string
  translucida?: boolean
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
}
