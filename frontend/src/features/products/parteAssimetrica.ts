import type { TipoArte } from '../../types/produto'
import { MODELOS_CANECA } from './modelosCaneca'

/** Produtos com cabo, canudo ou aba só de um lado: na prévia 3D essa parte gira junto com o corpo. */
export const TIPOS_ASSIMETRICOS = new Set<TipoArte>([
  'caneca',
  ...MODELOS_CANECA,
  'caneca-chope',
  'xicara',
  'xicara-cha',
  'copo-twister',
  'copo-termico',
])

export function temParteAssimetrica(tipo: TipoArte): boolean {
  return TIPOS_ASSIMETRICOS.has(tipo)
}
