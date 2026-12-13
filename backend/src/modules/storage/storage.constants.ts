/** Tamanho máximo de uma arte (um azulejo 30 x 40 cm a 300 dpi em PNG passa de 25 MB). */
export const TAMANHO_MAXIMO_ARTE_BYTES = 60 * 1024 * 1024;

/** Validade da URL pré-assinada de upload (PUT). */
export const EXPIRACAO_UPLOAD_SEGUNDOS = 10 * 60;

/** Validade da URL pré-assinada de download (GET). */
export const EXPIRACAO_DOWNLOAD_SEGUNDOS = 5 * 60;

/*
 * Só para exibir o PREVIEW (imagem pequena, nunca a arte de produção). A URL é assinada com a
 * data arredondada para o início da janela: dentro dela a URL é idêntica e o navegador reaproveita
 * a imagem. Ela vale a janela + 5 min, então quem a recebe tem sempre mais de 5 e até 15 min de uso.
 * Custo: uma URL vazada abre aquele preview por até 15 min (a de download vale 5).
 */
export const JANELA_ASSINATURA_PREVIEW_SEGUNDOS = 10 * 60;
export const EXPIRACAO_PREVIEW_SEGUNDOS =
  JANELA_ASSINATURA_PREVIEW_SEGUNDOS + EXPIRACAO_DOWNLOAD_SEGUNDOS;

/**
 * Cache-Control que o R2 devolve junto com o preview. `private`: só o navegador de quem abriu,
 * nunca proxy ou CDN. A chave é um UUID nunca regravado, daí o `immutable`.
 */
export const CACHE_CONTROL_PREVIEW = `private, max-age=${EXPIRACAO_PREVIEW_SEGUNDOS}, immutable`;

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

/** Rascunhos só aceitam imagem: arte HD e originais (PNG/JPEG) e o preview (WebP ou PNG). */
export const TIPOS_RASCUNHO_PERMITIDOS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const;
