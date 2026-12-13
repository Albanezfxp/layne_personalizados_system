import type { EspecImpressao } from '../../types/produto'

/*
 * Onde cada lado da arte cai no arquivo de impressão, em pixels. Contas puras, sem canvas.
 *
 * - Volta total (caneca): um arquivo só, do tamanho da faixa inteira. A arte 360° ocupa tudo;
 *   frente e verso ficam centrados cada um numa metade (verso à esquerda, frente à direita,
 *   a mesma ordem da faixa que dá a volta, com a alça nas pontas).
 * - Demais produtos: uma peça de largura x altura por lado impresso, lado a lado no arquivo.
 */

/** Limite de pixels do canvas: navegadores de celular (iOS) recusam acima de ~16,7 milhões. */
export const MAX_PIXELS_CANVAS = 16_770_000
const DPI_ALVO = 300

type LadoArte = 'frente' | 'verso' | 'volta'

export interface PlanoImpressao {
  largura: number
  altura: number
  /** Quantas peças do mesmo tamanho o arquivo tem, lado a lado. */
  pecas: number
  /** Medida real de cada peça. */
  larguraMm: number
  alturaMm: number
  /** Centro horizontal de cada lado no arquivo, em pixels. */
  centros: number[]
  /** True quando o limite do canvas obrigou a gerar abaixo de 300 dpi. */
  reduzida: boolean
}

export function planejarImpressao(impressao: EspecImpressao, lados: LadoArte[]): PlanoImpressao {
  const { larguraMm, alturaMm, modo } = impressao
  const pecas = modo === 'VOLTA' ? 1 : lados.length
  const ideal = DPI_ALVO / 25.4
  const maximo = Math.sqrt(MAX_PIXELS_CANVAS / (larguraMm * pecas * alturaMm))
  const pxPorMm = Math.min(ideal, maximo)
  const larguraPeca = Math.floor(larguraMm * pxPorMm + 0.5)
  const altura = Math.floor(alturaMm * pxPorMm + 0.5)

  const centros = lados.map((lado, i) => {
    if (modo !== 'VOLTA') return larguraPeca * (i + 0.5)
    if (lado === 'volta') return larguraPeca / 2
    return larguraPeca * (lado === 'verso' ? 0.25 : 0.75)
  })

  return {
    largura: larguraPeca * pecas,
    altura,
    pecas,
    larguraMm,
    alturaMm,
    centros,
    reduzida: pxPorMm < ideal,
  }
}
