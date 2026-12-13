/** Formatos de arte que a loja pode aceitar (extensões, como a API guarda). */
export const FORMATOS_ARTE = ['png', 'jpg', 'webp', 'svg', 'pdf'] as const
export type FormatoArte = (typeof FORMATOS_ARTE)[number]

export const ROTULO_FORMATO: Record<FormatoArte, string> = {
  png: 'PNG',
  jpg: 'JPG',
  webp: 'WEBP',
  svg: 'SVG',
  pdf: 'PDF',
}

/** Teto de tamanho de arte no servidor (MB). */
export const TAMANHO_ARTE_TETO_MB = 60

/** `GET /settings` (painel). */
export interface Configuracoes {
  storeName: string
  /** Só dígitos com DDI, ex.: 5583999999999. */
  whatsapp: string | null
  replyToEmail: string | null
  pickupAddress: string | null
  pickupHours: string | null
  footerPhrase: string
  lowStockThreshold: number
  allowPickup: boolean
  allowDelivery: boolean
  ordersPaused: boolean
  pausedMessage: string | null
  maxArtSizeMb: number
  acceptedArtTypes: FormatoArte[]
}

/** `GET /settings/public` (loja). */
export type ConfiguracoesPublicas = Pick<
  Configuracoes,
  | 'storeName'
  | 'whatsapp'
  | 'pickupAddress'
  | 'pickupHours'
  | 'footerPhrase'
  | 'allowPickup'
  | 'allowDelivery'
  | 'ordersPaused'
  | 'pausedMessage'
  | 'maxArtSizeMb'
  | 'acceptedArtTypes'
>
