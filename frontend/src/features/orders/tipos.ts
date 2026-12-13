/*
 * Tipos da tela de Pedidos do painel. Espelham as respostas de
 * backend/src/modules/orders (GET /orders e GET /orders/:id) e os enums do Prisma.
 * Os campos Decimal do Prisma chegam como string no JSON.
 */

export type StatusPedido = 'RECEBIDO' | 'EM_PRODUCAO' | 'PRONTO' | 'ENTREGUE'
export type StatusPagamento = 'PENDENTE' | 'PAGO' | 'FALHOU' | 'EXPIRADO' | 'REEMBOLSADO'
export type MetodoPagamento = 'PIX' | 'CREDITO' | 'DEBITO' | 'Á_VISTA'
export type TipoEntrega = 'RETIRADA' | 'ENTREGA'
export type ModoPersonalizacao = 'EDITOR_2D' | 'UPLOAD_SIMPLES'
export type TipoArquivoArte = 'ORIGINAL' | 'PREVIEW' | 'FINAL_HD'

/** Uma linha da lista (GET /orders). Não traz itens. */
export interface PedidoResumo {
  id: string
  number: number
  status: StatusPedido
  paymentStatus: StatusPagamento
  total: string
  deliveryType: TipoEntrega
  createdAt: string
  customer: { id: string; name: string }
}

export interface ArquivoArte {
  id: string
  type: TipoArquivoArte
  mimeType: string
  sizeBytes: number
  width: number | null
  height: number | null
}

export interface Personalizacao {
  mode: ModoPersonalizacao
  text: string | null
  notes: string | null
  positioningNotes: string | null
  /** Estado do canvas do editor 2D. Só no modo EDITOR_2D. */
  designJson?: unknown
  files: ArquivoArte[]
}

export interface ItemPedido {
  id: string
  productName: string
  variantName: string | null
  unitPrice: string
  quantity: number
  totalPrice: string
  customization: Personalizacao | null
}

export interface RegistroStatus {
  id: string
  fromStatus: StatusPedido | null
  toStatus: StatusPedido
  changedBy: string | null
  createdAt: string
}

/** GET /orders/:id */
export interface PedidoDetalhe extends Omit<PedidoResumo, 'customer'> {
  subtotal: string
  shippingFee: string
  notes: string | null
  /** Endereço de envio (snapshot). Nulo quando é RETIRADA. */
  addressZip?: string | null
  addressStreet?: string | null
  addressNumber?: string | null
  addressComplement?: string | null
  addressNeighborhood?: string | null
  addressCity?: string | null
  addressState?: string | null
  customer: { id: string; name: string; email: string; whatsapp: string }
  items: ItemPedido[]
  payments: { id: string; method: MetodoPagamento; status: StatusPagamento }[]
  statusHistory: RegistroStatus[]
}

export interface RespostaLista {
  data: PedidoResumo[]
  meta: { total: number }
}
