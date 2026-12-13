/*
 * Foto da prévia: o produto escolhido, na cor dele, com a arte aplicada. É o que a sacola mostra.
 * Junta as camadas do Visualizador3D (SVG do produto e canvas da arte) num só desenho, sem os
 * guias da área de impressão.
 */

/** Lado da imagem gerada, em pixels (a sacola mostra pequeno; fica guardada no aparelho). */
const LADO_FOTO = 320
/** Folga lateral, em unidades do desenho: a alça passa um pouco da caixa quando vira. */
const FOLGA = 40
const RESOLUCAO = 2

/** Propriedades que vêm do CSS e se perdem quando o SVG vira imagem. */
const ESTILOS_SVG = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'opacity',
  'stop-color',
  'stop-opacity',
  'font-family',
  'font-size',
  'font-weight',
  'visibility',
  'display',
]

function copiarSvg(original: SVGSVGElement, largura: number, altura: number): string {
  const copia = original.cloneNode(true) as SVGSVGElement
  const origens = original.querySelectorAll<SVGElement>('*')
  copia.querySelectorAll<SVGElement>('*').forEach((el, i) => {
    const estilo = getComputedStyle(origens[i])
    for (const nome of ESTILOS_SVG) el.style.setProperty(nome, estilo.getPropertyValue(nome))
  })
  copia.querySelectorAll('[data-guia]').forEach((el) => el.remove())

  const [, , vbLargura, vbAltura] = (original.getAttribute('viewBox') ?? `0 0 ${largura} ${altura}`).split(/\s+/).map(Number)
  const folga = (FOLGA * vbLargura) / largura
  copia.setAttribute('viewBox', `${-folga} 0 ${vbLargura + 2 * folga} ${vbAltura}`)
  copia.setAttribute('width', String((largura + 2 * FOLGA) * RESOLUCAO))
  copia.setAttribute('height', String(altura * RESOLUCAO))
  copia.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copia.removeAttribute('class')
  copia.removeAttribute('style')
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copia))}`
}

function carregar(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível fotografar a prévia.'))
    img.src = url
  })
}

function criarCanvas(largura: number, altura: number) {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const g = canvas.getContext('2d', { willReadFrequently: true })
  if (!g) throw new Error('Canvas 2D indisponível')
  return { canvas, g }
}

/** Caixa do que não é transparente. */
function limites(g: CanvasRenderingContext2D, largura: number, altura: number) {
  const { data } = g.getImageData(0, 0, largura, altura)
  let x0 = largura
  let y0 = altura
  let x1 = 0
  let y1 = 0
  for (let y = 0; y < altura; y += 1) {
    for (let x = 0; x < largura; x += 1) {
      if (data[(y * largura + x) * 4 + 3] < 12) continue
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x + 1)
      y1 = Math.max(y1, y + 1)
    }
  }
  return x1 > x0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: largura, h: altura }
}

/**
 * Fotografa o palco da prévia como ele está agora. Tudo que vem da tela é lido antes do primeiro
 * `await`, então quem chama pode girar a prévia de volta logo em seguida.
 */
export async function fotografarPeca(palco: HTMLElement, largura: number, altura: number): Promise<string> {
  const camadas = [...palco.querySelectorAll<SVGSVGElement | HTMLCanvasElement>(':scope > svg, :scope > canvas, :scope > div > svg')].map(
    (camada) => {
      if (!(camada instanceof HTMLCanvasElement)) return copiarSvg(camada, largura, altura)
      const copia = criarCanvas(largura * RESOLUCAO, altura * RESOLUCAO)
      copia.g.drawImage(camada, 0, 0, copia.canvas.width, copia.canvas.height)
      return copia.canvas
    },
  )

  const total = criarCanvas((largura + 2 * FOLGA) * RESOLUCAO, altura * RESOLUCAO)
  for (const camada of camadas) {
    if (typeof camada === 'string') total.g.drawImage(await carregar(camada), 0, 0)
    else total.g.drawImage(camada, FOLGA * RESOLUCAO, 0)
  }

  // Recorta a peça e centraliza num quadrado, para qualquer produto ocupar bem a miniatura.
  const corte = limites(total.g, total.canvas.width, total.canvas.height)
  const foto = criarCanvas(LADO_FOTO, LADO_FOTO)
  const escala = LADO_FOTO / Math.max(corte.w, corte.h)
  const w = corte.w * escala
  const h = corte.h * escala
  foto.g.imageSmoothingQuality = 'high'
  foto.g.drawImage(total.canvas, corte.x, corte.y, corte.w, corte.h, (LADO_FOTO - w) / 2, (LADO_FOTO - h) / 2, w, h)
  // Onde o navegador não gera WebP, sai PNG.
  return foto.canvas.toDataURL('image/webp', 0.85)
}
