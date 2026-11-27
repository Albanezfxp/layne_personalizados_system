import type { TipoArte } from '../../types/produto'

/*
 * Modelos de caneca: cada um tem a própria silhueta no catálogo (alça de coração, glitter...),
 * mas a geometria é a da caneca comum (área de impressão, prévia 3D, editor, café servido).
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

/** No modelo com alça e interior de cor, a cor escolhida vai na alça e no interior: o corpo é branco. */
export function corDoCorpo(tipo: TipoArte, hex: string): string {
  return tipo === 'caneca-interior-cor' ? BRANCO : hex
}
