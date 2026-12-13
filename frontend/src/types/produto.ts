export type CategoriaId =
  | 'canecas'
  | 'xicaras'
  | 'copos'
  | 'tacas'
  | 'squeezes'
  | 'embalagens'
  | 'carregadores'
  | 'capinhas'
  | 'azulejos'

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
  | 'caneca-interior-cor'
  | 'caneca-coracao'
  | 'caneca-glitter'
  | 'caneca-magica'
  | 'caneca-casal'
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
  | 'azulejo'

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

/** Como a arte vai para a impressora (espelha o DesignTemplate do banco). */
export interface EspecImpressao {
  /** Largura em mm. Na volta total é a faixa inteira; em frente e verso, a de cada lado. */
  larguraMm: number
  alturaMm: number
  modo: 'VOLTA' | 'FRENTE' | 'FRENTE_VERSO' | 'PECA_INTEIRA'
  tecnica: 'SUBLIMACAO' | 'DTF' | 'LASER'
  espelhar: boolean
}

export type Destaque = 'mais-vendido' | 'novo'

/** Variante do banco: cor (slug) × opção. O id vai no pedido para baixar o estoque. */
export interface VarianteProduto {
  id: string
  corId: string | null
  opcao: string | null
  estoque: number
}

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
  /** Sob demanda: sem limite de quantidade (a Layne produz sob encomenda); o estoque das variantes é ignorado. */
  sobDemanda?: boolean
  areaImpressao?: string
  /** Obrigatório nos personalizáveis. */
  impressao?: EspecImpressao
  destaque?: Destaque
  variacao?: VariacaoProduto
  /** Fotos reais, na ordem da galeria (a primeira é a capa do card). */
  fotos?: FotoProduto[]
  /** Variantes do banco; ausente enquanto o produto só existe no catálogo fixo. */
  variantes?: VarianteProduto[]
}
