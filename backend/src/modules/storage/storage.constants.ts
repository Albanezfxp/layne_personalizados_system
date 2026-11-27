/** Tamanho máximo de uma arte (um azulejo 30 x 40 cm a 300 dpi em PNG passa de 25 MB). */
export const TAMANHO_MAXIMO_ARTE_BYTES = 60 * 1024 * 1024;

/** Validade da URL pré-assinada de upload (PUT). */
export const EXPIRACAO_UPLOAD_SEGUNDOS = 10 * 60;

/** Validade da URL pré-assinada de download (GET). */
export const EXPIRACAO_DOWNLOAD_SEGUNDOS = 5 * 60;

/** Content-Type permitido -> extensão gravada na chave. */
export const TIPOS_ARTE_PERMITIDOS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
} as const;

export type ContentTypeArte = keyof typeof TIPOS_ARTE_PERMITIDOS;

export const STORAGE_S3_CLIENT = Symbol('STORAGE_S3_CLIENT');
export const STORAGE_BUCKET = Symbol('STORAGE_BUCKET');

/** Prefixo das artes ainda sem pedido. A regra de Lifecycle do bucket apaga após 1 dia. */
export const PREFIXO_RASCUNHO = 'rascunhos/';

/** Prefixo das artes já vinculadas a um pedido. */
export const PREFIXO_ARTES = 'artes/';

/** Rascunhos só aceitam imagem (a arte HD do editor e o preview). */
export const TIPOS_RASCUNHO_PERMITIDOS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
} as const;
