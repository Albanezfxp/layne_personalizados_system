/*
 * Modelo do carrinho no navegador.
 *
 * Por enquanto o carrinho vive só no localStorage (o catálogo ainda é mock). Quando o pedido
 * for enviado ao backend, cada item vira um OrderItem + ItemCustomization; os nomes abaixo
 * já seguem esses campos para facilitar o mapeamento.
 */

export interface PersonalizacaoItem {
  /** Resumo legível da arte, ex.: "com 2 textos e 1 imagem". */
  resumo: string
  observacoes: string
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
  uf: '',
  pagamento: 'PIX',
}

export const UNIDADES_MAX = 999
