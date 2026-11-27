import type { EspecImpressao, TipoArte } from '../../types/produto'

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
  // Modelos de caneca: mesma área da caneca comum (o template de impressão é o mesmo).
  'caneca-interior-cor': { x: 52, y: 66, w: 44, h: 52 },
  'caneca-coracao': { x: 52, y: 66, w: 44, h: 52 },
  'caneca-glitter': { x: 52, y: 66, w: 44, h: 52 },
  'caneca-magica': { x: 52, y: 66, w: 44, h: 52 },
  'caneca-casal': { x: 52, y: 66, w: 44, h: 52 },
  'caneca-chope': { x: 56, y: 52, w: 35, h: 40 },
  xicara: { x: 60, y: 90, w: 36, h: 20 },
  'xicara-cha': { x: 52, y: 84, w: 52, h: 20 },
  'copo-long': { x: 64, y: 44, w: 32, h: 62 },
  'copo-termico': { x: 63, y: 64, w: 35, h: 40 },
  'copo-twister': { x: 64, y: 74, w: 32, h: 40 },
  taca: { x: 56, y: 37, w: 48, h: 30 },
  squeeze: { x: 64, y: 64, w: 32, h: 54 },
  garrafa: { x: 62, y: 78, w: 36, h: 12 },
  caixa: null,
  carregador: null,
  'carregador-inducao': null,
  capinha: null,
  // O azulejo depende da medida da peça: veja areaDe().
  azulejo: { x: 20, y: 20, w: 120, h: 120 },
}

/** Área do produto no desenho, na mesma proporção da medida real de impressão. */
export function areaDe(tipo: TipoArte, impressao?: EspecImpressao): Area | null {
  if (tipo !== 'azulejo' || !impressao) return AREAS[tipo]
  const escala = 120 / Math.max(impressao.larguraMm, impressao.alturaMm)
  const w = Math.round(impressao.larguraMm * escala)
  const h = Math.round(impressao.alturaMm * escala)
  return { x: Math.round((160 - w) / 2), y: Math.round((160 - h) / 2), w, h }
}
