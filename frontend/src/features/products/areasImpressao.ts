import type { TipoArte } from '../../types/produto'

/** Retângulo no viewBox 160 x 160 das artes dos produtos. */
export interface Area {
  x: number
  y: number
  w: number
  h: number
}

/** Área de impressão de cada silhueta (o "template" do produto no editor). */
export const AREAS: Record<TipoArte, Area | null> = {
  caneca: { x: 52, y: 66, w: 44, h: 52 },
  'caneca-chope': { x: 56, y: 44, w: 36, h: 62 },
  xicara: { x: 60, y: 90, w: 36, h: 20 },
  'xicara-cha': { x: 52, y: 84, w: 52, h: 20 },
  'copo-long': { x: 64, y: 44, w: 32, h: 62 },
  'copo-termico': { x: 62, y: 60, w: 36, h: 50 },
  'copo-twister': { x: 64, y: 74, w: 32, h: 40 },
  taca: { x: 56, y: 37, w: 48, h: 30 },
  squeeze: { x: 64, y: 64, w: 32, h: 54 },
  garrafa: { x: 66, y: 58, w: 28, h: 62 },
  caixa: null,
  carregador: null,
  'carregador-inducao': null,
  capinha: null,
}
