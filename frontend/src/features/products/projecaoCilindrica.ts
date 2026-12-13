import {
  FONTES,
  centroLado,
  fonteDe,
  larguraLado,
  tamanhoElemento,
  type ElementoArte,
  type Faixa,
  type Lado,
} from './personalizacao'

/*
 * Projeção da arte no cilindro, feita em canvas.
 *
 * 1. A arte é desenhada UMA vez, plana, numa faixa que dá a volta (u em unidades do SVG do produto,
 *    PX_POR_UNIDADE pixels por unidade): imagens e textos de cada lado, recortados no lado.
 * 2. Para mostrar o produto num ângulo, cada coluna de pixels do cilindro amostra a faixa no ponto
 *    que fica ali (u = (phi + ângulo) * raio) e comprime conforme a curvatura.
 *
 * Diferente de fatiar o SVG com clip-paths, não há emendas entre fatias nem tracejado quebrado.
 */

/** Resolução da faixa plana: pixels por unidade do SVG do produto. */
export const PX_POR_UNIDADE = 4

/** Maior trecho da faixa (em unidades) que uma coluna de pixels amostra, perto da borda do cilindro. */
const AMOSTRA_MAX = 24

function modulo(valor: number, base: number): number {
  return ((valor % base) + base) % base
}

/** Converte `var(--fonte-titulo)` na lista de famílias real (o canvas não entende var()). */
function familiaCss(familia: string): string {
  const m = familia.match(/^var\((--[^)]+)\)$/)
  if (!m) return familia
  return getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || 'sans-serif'
}

/** Garante que as fontes dos textos estejam carregadas antes de desenhar no canvas. */
export function carregarFontes(): Promise<unknown> {
  return Promise.all(FONTES.map((f) => document.fonts.load(`${f.peso} 24px ${familiaCss(f.familia)}`)))
}

export interface EntradaPlana {
  faixa: Faixa
  lados: Lado[]
  /** Só os elementos que vão para a impressão, do fundo para o topo. */
  elementos: ElementoArte[]
  imagem: (url: string) => HTMLImageElement | undefined
}

export interface FaixaPlana {
  /** A faixa com cópias à esquerda e à direita, para amostrar além da emenda sem cortes. */
  canvas: HTMLCanvasElement
  /** Pixels de folga de cada lado. */
  folga: number
}

export interface EntradaLado {
  faixa: Faixa
  lado: Lado
  /** Posição e largura do lado no canvas, em pixels. */
  x: number
  largura: number
  altura: number
  /** Pixels por unidade do SVG. */
  K: number
  elementos: ElementoArte[]
  imagem: (url: string) => HTMLImageElement | undefined
  /** Raio dos cantos do recorte: só a prévia arredonda; a impressão sai com cantos retos. */
  cantos?: number
}

/** Desenha um lado da arte (imagens e textos), recortado nos limites dele. */
export function desenharLado(g: CanvasRenderingContext2D, e: EntradaLado) {
  const { x, largura, altura, K, imagem } = e
  const larguraUnidades = larguraLado(e.faixa, e.lado)
  g.save()
  g.beginPath()
  if (e.cantos && typeof g.roundRect === 'function') g.roundRect(x, 0, largura, altura, e.cantos)
  else g.rect(x, 0, largura, altura)
  g.clip()

  for (const el of e.elementos.filter((el) => el.lado === e.lado)) {
    const { w, h, fonte } = tamanhoElemento(el, e.faixa.area.h)
    g.save()
    // x é relativo ao centro do lado: se o canvas arredondar a largura, a arte continua centrada.
    g.translate(x + largura / 2 + (el.x - 0.5) * larguraUnidades * K, el.y * altura)
    if (el.rotacao) g.rotate((el.rotacao * Math.PI) / 180)
    if (el.tipo === 'imagem') {
      const img = imagem(el.imagem.url)
      if (img?.complete && img.naturalWidth > 0) g.drawImage(img, (-w * K) / 2, (-h * K) / 2, w * K, h * K)
    } else {
      const texto = el.texto.trim()
      if (texto) {
        const f = fonteDe(el.fonte)
        g.font = `${f.peso} ${(fonte ?? 0) * K}px ${familiaCss(f.familia)}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillStyle = el.cor
        g.fillText(texto, 0, 0)
      }
    }
    g.restore()
  }
  g.restore()
}

/** Desenha a arte plana da prévia (a faixa que dá a volta no produto, ou só a arte 360°). */
export function desenharFaixaPlana({ faixa, lados, elementos, imagem }: EntradaPlana): FaixaPlana {
  const K = PX_POR_UNIDADE
  const C = faixa.circunferencia
  const largura = Math.ceil((faixa.voltaInteira ? faixa.larguraVolta : C) * K)
  const altura = Math.ceil(faixa.area.h * K)
  const folga = Math.ceil(AMOSTRA_MAX * K)

  const plano = document.createElement('canvas')
  plano.width = largura
  plano.height = altura
  const g = plano.getContext('2d')
  if (!g) throw new Error('Canvas 2D indisponível')

  // 360°: a arte tem começo e fim (no cabo), não precisa das cópias que fecham a volta.
  if (faixa.voltaInteira) {
    desenharLado(g, { faixa, lado: 'volta', x: 0, largura, altura, K, elementos, imagem })
    return { canvas: plano, folga: 0 }
  }

  for (const lado of lados) {
    const larg = larguraLado(faixa, lado)
    const inicio = modulo(centroLado(faixa, lado) - larg / 2, C)
    // Três cópias: o lado pode cruzar a emenda da faixa.
    for (const volta of [-1, 0, 1]) {
      const x = (inicio + volta * C) * K
      desenharLado(g, { faixa, lado, x, largura: larg * K, altura, K, elementos, imagem, cantos: 6 * K })
    }
  }

  const comFolga = document.createElement('canvas')
  comFolga.width = largura + 2 * folga
  comFolga.height = altura
  const gf = comFolga.getContext('2d')
  if (!gf) throw new Error('Canvas 2D indisponível')
  gf.drawImage(plano, folga, 0)
  gf.drawImage(plano, folga - largura, 0)
  gf.drawImage(plano, folga + largura, 0)
  return { canvas: comFolga, folga }
}

/**
 * Projeta a faixa plana no cilindro, no ângulo dado (radianos), coluna de pixels por coluna.
 * `escala` = pixels do canvas por unidade do viewBox do produto.
 */
export function projetarNoCilindro(
  ctx: CanvasRenderingContext2D,
  plano: FaixaPlana,
  faixa: Faixa,
  angulo: number,
  escala: number,
) {
  const K = PX_POR_UNIDADE
  const { raio, centroX, circunferencia: C, area } = faixa
  const x0 = Math.floor((centroX - raio) * escala)
  const x1 = Math.ceil((centroX + raio) * escala)
  const topo = area.y * escala
  const alto = area.h * escala

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  for (let dx = x0; dx < x1; dx += 1) {
    const s = ((dx + 0.5) / escala - centroX) / raio
    if (s <= -1 || s >= 1) continue
    const cos = Math.sqrt(1 - s * s)
    const u = modulo((Math.asin(s) + angulo) * raio, C)
    let origem = u * K + plano.folga
    let esticar = 1
    if (faixa.voltaInteira) {
      // Distância até o centro da arte, no cilindro; além do arco fica o cabo, sem arte.
      const delta = modulo(u - centroLado(faixa, 'volta') + C / 2, C) - C / 2
      if (Math.abs(delta) > faixa.arcoVolta / 2) continue
      esticar = faixa.larguraVolta / faixa.arcoVolta
      origem = (delta * esticar + faixa.larguraVolta / 2) * K
    }
    // Quanto da faixa cabe nesta coluna: cresce perto das bordas, onde a superfície "foge" de lado.
    const trecho = Math.min(1 / (escala * Math.max(cos, 0.04)), AMOSTRA_MAX)
    const sw = trecho * K * esticar
    // Na arte 360° a coluna desce junto com a curva da boca e do fundo.
    const curvaTopo = faixa.curva ? faixa.curva.topo * cos * escala : 0
    const curvaBase = faixa.curva ? faixa.curva.base * cos * escala : 0
    ctx.drawImage(plano.canvas, origem - sw / 2, 0, sw, plano.canvas.height, dx, topo + curvaTopo, 1, alto + curvaBase - curvaTopo)
  }

  // Luz do cilindro: escurece a arte nas bordas e deixa o brilho no centro, como o corpo do produto.
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  const luz = ctx.createLinearGradient(x0, 0, x1, 0)
  luz.addColorStop(0, 'rgb(0 0 0 / 0.24)')
  luz.addColorStop(0.18, 'rgb(0 0 0 / 0.04)')
  luz.addColorStop(0.42, 'rgb(0 0 0 / 0)')
  luz.addColorStop(0.78, 'rgb(0 0 0 / 0.1)')
  luz.addColorStop(1, 'rgb(0 0 0 / 0.28)')
  ctx.fillStyle = luz
  ctx.fillRect(x0, topo, x1 - x0, alto + (faixa.curva ? faixa.curva.base * escala : 0))
  ctx.restore()
}
