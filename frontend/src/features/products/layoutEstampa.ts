/*
 * Posição e tamanho do texto e da imagem dentro da área de impressão, em coordenadas
 * normalizadas (0 a 1). Por serem relativas à área, a mesma posição vale para qualquer
 * produto (caneca, copo, squeeze...), cada um com a sua área de impressão.
 */

export type ElementoEstampa = 'texto' | 'imagem'

/** Centro do elemento (x, y de 0 a 1 dentro da área) e escala sobre o tamanho padrão. */
export interface Posicao {
  x: number
  y: number
  escala: number
}

/** `null` = posição automática (centralizado, ou imagem em cima e texto embaixo). */
export type AjustesEstampa = Record<ElementoEstampa, Posicao | null>

export const AJUSTES_AUTOMATICOS: AjustesEstampa = { texto: null, imagem: null }

export const ESCALA_MIN = 0.5
export const ESCALA_MAX = 1.6

/** Caixa normalizada: canto superior esquerdo, largura e altura (0 a 1 = a área toda). */
export interface Caixa {
  x: number
  y: number
  w: number
  h: number
  escala: number
}

interface Base {
  cx: number
  cy: number
  w: number
  h: number
}

/** Layout automático. `juntos` = texto e imagem ao mesmo tempo. */
function base(elemento: ElementoEstampa, juntos: boolean): Base {
  if (elemento === 'imagem') return juntos ? { cx: 0.5, cy: 0.33, w: 0.88, h: 0.58 } : { cx: 0.5, cy: 0.5, w: 0.88, h: 0.88 }
  return juntos ? { cx: 0.5, cy: 0.81, w: 1, h: 0.34 } : { cx: 0.5, cy: 0.5, w: 1, h: 1 }
}

export function posicaoPadrao(elemento: ElementoEstampa, juntos: boolean): Posicao {
  const b = base(elemento, juntos)
  return { x: b.cx, y: b.cy, escala: 1 }
}

export function caixaEstampa(elemento: ElementoEstampa, juntos: boolean, ajuste: Posicao | null): Caixa {
  const b = base(elemento, juntos)
  const p = ajuste ?? posicaoPadrao(elemento, juntos)
  const w = b.w * p.escala
  const h = b.h * p.escala
  return { x: p.x - w / 2, y: p.y - h / 2, w, h, escala: p.escala }
}

export function limitar(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor))
}
