import type { EspecImpressao, Produto } from '../../types/produto'
import { areaDe } from '../products/areasImpressao'
import { planejarImpressao } from '../products/geometriaImpressao'
import { criarFaixa, impressaoDaPeca } from '../products/personalizacao'
import type { Impressao } from './folhaImpressao'

/*
 * Simulação "Na caneca" da ficha de produção. O preview é o arquivo de impressão inteiro (na
 * caneca, a volta toda), então a vista de um lado mostra só o trecho dele, com a mesma geometria
 * usada para gerar o arquivo.
 */

export interface VistaCaneca {
  lado: 'frente' | 'verso'
  /** Centro do trecho no arquivo, em fração da largura (0 a 1). */
  centro: number
  /** Largura do trecho, em fração da largura do arquivo. */
  fracao: number
  /** Largura dividida pela altura do trecho. */
  proporcao: number
}

/**
 * Vistas dos lados impressos de um pedido feito no editor. Null quando o produto não é caneca ou
 * o design não diz o que foi impresso.
 */
export function vistasNaCaneca(produto: Produto, impressao: Impressao, designJson: unknown): VistaCaneca[] | null {
  // Produto renomeado ou fora do catálogo não tem a especificação: arquivo bem deitado é a volta.
  const volta = impressao.pecas === 1 && impressao.larguraMm >= impressao.alturaMm * 1.5
  const cadastrada: EspecImpressao | undefined = produto.impressao ?? (volta ? { ...impressao, modo: 'VOLTA' } : undefined)
  const espec = cadastrada && impressaoDaPeca(produto.arte, cadastrada)
  const area = areaDe(produto.arte, espec)
  if (!produto.arte.startsWith('caneca') || !espec || !area) return null
  // O designJson vem do navegador do cliente: confere antes de usar.
  const modo = (designJson as { modo?: unknown } | null)?.modo
  if (modo !== 'frente' && modo !== 'verso' && modo !== 'frente-verso' && modo !== 'volta') return null
  // A arte 360° passa pelos dois lados.
  const lados: VistaCaneca['lado'][] = modo === 'frente' || modo === 'verso' ? [modo] : ['frente', 'verso']

  if (espec.modo === 'VOLTA') {
    // A medida é a do pedido (a que gerou o arquivo), mesmo que o catálogo tenha mudado depois.
    const medida = { ...espec, larguraMm: impressao.larguraMm, alturaMm: impressao.alturaMm }
    const faixa = criarFaixa(produto.arte, area, medida)
    const plano = planejarImpressao(medida, lados)
    const proporcao = faixa.area.w / faixa.area.h
    const fracao = (proporcao * impressao.alturaMm) / impressao.larguraMm
    return lados.map((lado, i) => ({ lado, centro: plano.centros[i] / plano.largura, fracao, proporcao }))
  }

  // Frente e verso separados: o arquivo tem uma peça por lado impresso, lado a lado.
  return lados.slice(0, impressao.pecas).map((lado, i) => ({
    lado,
    centro: (i + 0.5) / impressao.pecas,
    fracao: 1 / impressao.pecas,
    proporcao: impressao.larguraMm / impressao.alturaMm,
  }))
}
