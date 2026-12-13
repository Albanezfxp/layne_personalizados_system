/** Extensões de arte que o cliente pode enviar, na ordem em que aparecem no painel. */
export const TIPOS_ARTE_CONFIGURAVEIS = [
  'png',
  'jpg',
  'webp',
  'svg',
  'pdf',
] as const;

export type TipoArte = (typeof TIPOS_ARTE_CONFIGURAVEIS)[number];

/** Teto do tamanho de arte: o mesmo limite fixo do armazenamento (storage.constants). */
export const TAMANHO_MAXIMO_ARTE_MB_TETO = 60;

/** Valores usados enquanto a Layne não salvou nada (e no primeiro acesso, antes da linha existir). */
export const CONFIGURACOES_PADRAO = {
  storeName: 'Layne Personalizados',
  whatsapp: null,
  replyToEmail: null,
  pickupAddress: null,
  pickupHours: null,
  footerPhrase: 'Pedidos só pelo site · Envio ou retirada',
  lowStockThreshold: 5,
  allowPickup: true,
  allowDelivery: true,
  ordersPaused: false,
  pausedMessage: null,
  maxArtSizeMb: TAMANHO_MAXIMO_ARTE_MB_TETO,
  acceptedArtTypes: [...TIPOS_ARTE_CONFIGURAVEIS] as string[],
} as const;
