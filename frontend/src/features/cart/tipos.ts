/*
 * Modelo do carrinho no navegador.
 *
 * Por enquanto o carrinho vive só no localStorage (o catálogo ainda é mock). Quando o pedido
 * for enviado ao backend, cada item vira um OrderItem + ItemCustomization; os nomes abaixo
 * já seguem esses campos para facilitar o mapeamento.
 */

/** Arte gerada no editor e já enviada ao R2 (prefixo rascunhos/, apagado em 1 dia se o pedido não fechar). */
export interface ArteEnviada {
  chaveHd: string
  chavePreview: string
  /** Imagens que o cliente enviou, sem alteração. Ausente em itens antigos. */
  originais?: Array<{ chave: string; largura: number; altura: number }>
  /** Miniatura (data URL) do arquivo da arte. Ausente em itens antigos. */
  miniatura?: string
  /** Foto (data URL) do produto escolhido com a arte aplicada: o que a sacola mostra. */
  naPeca?: string
  largura: number
  altura: number
  enviadaEm: number
}

/** Rascunhos expiram em 1 dia no bucket; com folga, avisamos antes disso. */
export const VALIDADE_ARTE_MS = 23 * 60 * 60 * 1000

export interface PersonalizacaoItem {
  /** Resumo legível da arte, ex.: "com 2 textos e 1 imagem". */
  resumo: string
  observacoes: string
  /** Presente quando a arte veio do editor 2D. Sem isso, o item segue o fluxo simples. */
  arte?: ArteEnviada
  /** Estado do editor (elementos, modo, fundo), sem as imagens: elas ficam em `arte`. */
  designJson?: unknown
}

export interface ItemCarrinho {
  /** Identificador da linha (não do produto): o mesmo produto pode aparecer com artes diferentes. */
  id: string
  produtoId: string
  corId: string
  unidades: number
  /** Opção escolhida na variação do produto (ex.: "iPhone 15"); ausente em itens antigos. */
  variacao?: string | null
  personalizacao: PersonalizacaoItem | null
  adicionadoEm: number
}

export type TipoEntrega = 'RETIRADA' | 'ENTREGA'
export type FormaPagamento = 'PIX' | 'CARTAO'

export interface DadosCheckout {
  nome: string
  whatsapp: string
  email: string
  entrega: TipoEntrega
  cep: string
  rua: string
  numero: string
  complemento: string
  bairro: string
  cidade: string
  uf: string
  pagamento: FormaPagamento
}

export const DADOS_CHECKOUT_VAZIOS: DadosCheckout = {
  nome: '',
  whatsapp: '',
  email: '',
  entrega: 'RETIRADA',
  cep: '',
  rua: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: 'PB',
  pagamento: 'PIX',
}

export const UNIDADES_MAX = 9999
