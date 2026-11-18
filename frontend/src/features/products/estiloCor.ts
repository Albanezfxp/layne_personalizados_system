import type { CSSProperties } from 'react'
import type { CorProduto } from '../../types/produto'

/** Passa a cor do produto para o CSS como --cor-swatch (pingos, filtros, swatches). */
export function estiloCor(cor: CorProduto): CSSProperties {
  return { '--cor-swatch': cor.hex } as CSSProperties
}
