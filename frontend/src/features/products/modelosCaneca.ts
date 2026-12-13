import type { TipoArte } from '../../types/produto'
import { misturar } from '../../utils/cor'

/*
 * Modelos de caneca: cada um tem a própria silhueta no catálogo (alça de coração, glitter...),
 * mas a geometria é a da caneca comum (área de impressão, prévia 3D, editor).
 */

export const MODELOS_CANECA = new Set<TipoArte>([
  'caneca-interior-cor',
  'caneca-coracao',
  'caneca-glitter',
  'caneca-magica',
  'caneca-casal',
])

/** Silhueta cuja geometria o tipo usa: os modelos de caneca viram "caneca". */
export function arteBase(tipo: TipoArte): TipoArte {
  return MODELOS_CANECA.has(tipo) ? 'caneca' : tipo
}

const BRANCO = '#FFFFFF'
const PRETO = '#000000'

/**
 * Modelos de porcelana branca em que a cor escolhida vai só na alça e no interior (fotos da Layne):
 * a alça sai do corpo com um "pescoço" branco curto e só depois fica colorida.
 */
export const ALCA_E_INTERIOR_DE_COR = new Set<TipoArte>(['caneca-interior-cor', 'caneca-coracao'])

/**
 * O glitter espalha a luz em vez de refletir como esmalte liso: na foto, a caneca prata fica num
 * cinza médio (mais fechado que o prata da paleta), e o brilho vem dos pontinhos claros.
 */
const ESCURECER_GLITTER = 0.26
/** Cinza levemente quente do glitter na foto (o prata da paleta puxa para o azul). */
const TOM_GLITTER = '#A19E95'

export function corDoCorpo(tipo: TipoArte, hex: string): string {
  if (ALCA_E_INTERIOR_DE_COR.has(tipo)) return BRANCO
  if (tipo === 'caneca-glitter') return misturar(misturar(hex, PRETO, ESCURECER_GLITTER), TOM_GLITTER, 0.3)
  return hex
}

/** A caneca com glitter é esmaltada de branco por dentro; nas demais, o interior segue a cor escolhida. */
export function corDoInterior(tipo: TipoArte, hex: string): string {
  return tipo === 'caneca-glitter' ? BRANCO : hex
}
