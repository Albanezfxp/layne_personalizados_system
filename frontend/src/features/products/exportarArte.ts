import {
  centroLado,
  larguraLado,
  lerAreaCm,
  type ElementoArte,
  type Faixa,
  type Fundo,
  type Lado,
} from './personalizacao'
import { carregarFontes, desenharFaixaPlana } from './projecaoCilindrica'

/*
 * Exportação da arte final em alta resolução (o arquivo que a Layne baixa para imprimir).
 *
 * Reaproveita o desenho plano da prévia 3D (desenharFaixaPlana), só que com mais pixels por unidade
 * do SVG: o alvo é 300 dpi na área de impressão real do produto. Depois recorta só os lados
 * impressos (sem as cópias de folga que a prévia usa para a emenda) e junta lado a lado.
 */

const DPI_ALVO = 300
/** Sem a medida em cm do produto, usa um valor fixo (≈ 3x a prévia). */
const PX_POR_UNIDADE_PADRAO = 12
/** Limite de pixels do canvas: navegadores de celular (iOS) recusam acima de ~16,7 milhões. */
const MAX_PIXELS_CANVAS = 16_000_000
const LARGURA_PREVIEW = 800

export interface EntradaExportacao {
  faixa: Faixa
  lados: Lado[]
  elementos: ElementoArte[]
  fundo: Fundo | null
  /** Texto da área de impressão do produto, ex.: "20 × 9 cm". */
  areaImpressao?: string
}

export interface ArteExportada {
  /** PNG em alta resolução (mestre da impressão). */
  hd: Blob
  /** JPEG pequeno para a miniatura da fila. */
  preview: Blob
  largura: number
  altura: number
  /** True quando o limite do canvas obrigou a gerar abaixo de 300 dpi. */
  reduzida: boolean
}

const modulo = (valor: number, base: number) => ((valor % base) + base) % base

function carregarImagem(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível ler uma das imagens da arte.'))
    img.src = url
  })
}

function paraBlob(canvas: HTMLCanvasElement, tipo: string, qualidade?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Não foi possível gerar a imagem da arte.'))), tipo, qualidade),
  )
}

/** Pixels por unidade do SVG para chegar a 300 dpi, respeitando o teto do canvas. */
export function calcularPxPorUnidade(faixa: Faixa, lados: Lado[], areaImpressao?: string) {
  const cm = lerAreaCm(areaImpressao)
  const ideal = cm ? (cm.alturaCm * DPI_ALVO) / 2.54 / faixa.area.h : PX_POR_UNIDADE_PADRAO
  const larguraUnidades = lados.reduce((soma, l) => soma + larguraLado(faixa, l), 0)
  const folga = 1 + (2 * 24) / faixa.circunferencia
  // O canvas intermediário tem a circunferência inteira mais a folga lateral.
  const pixelsNaEscala1 = faixa.circunferencia * folga * faixa.area.h
  const maximo = Math.sqrt(MAX_PIXELS_CANVAS / pixelsNaEscala1)
  const px = Math.min(ideal, maximo)
  return { px, reduzida: px < ideal, larguraUnidades }
}

export async function exportarArteHD({ faixa, lados, elementos, fundo, areaImpressao }: EntradaExportacao): Promise<ArteExportada> {
  if (lados.length === 0) throw new Error('Nenhum lado para imprimir.')
  await carregarFontes()

  const urls = new Set<string>()
  for (const el of elementos) if (el.tipo === 'imagem') urls.add(el.imagem.url)
  if (fundo?.tipo === 'imagem') urls.add(fundo.imagem.url)
  const imagens = new Map<string, HTMLImageElement>()
  await Promise.all([...urls].map(async (u) => imagens.set(u, await carregarImagem(u))))

  const { px, reduzida } = calcularPxPorUnidade(faixa, lados, areaImpressao)
  const plano = desenharFaixaPlana({
    faixa,
    lados,
    elementos,
    fundo,
    imagem: (url) => imagens.get(url),
    pxPorUnidade: px,
  })

  const C = faixa.circunferencia
  const largurasPx = lados.map((l) => Math.round(larguraLado(faixa, l) * px))
  const altura = Math.round(faixa.area.h * px)
  const largura = largurasPx.reduce((a, b) => a + b, 0)

  const saida = document.createElement('canvas')
  saida.width = largura
  saida.height = altura
  const g = saida.getContext('2d')
  if (!g) throw new Error('Canvas 2D indisponível')

  const larguraPlano = plano.canvas.width - 2 * plano.folga
  let destinoX = 0
  lados.forEach((lado, i) => {
    const alvoLarg = largurasPx[i]
    const inicioPx = Math.round(modulo(centroLado(faixa, lado) - larguraLado(faixa, lado) / 2, C) * px)
    // O lado pode cruzar a emenda da faixa: copia em até dois pedaços.
    const primeiro = Math.min(alvoLarg, larguraPlano - inicioPx)
    g.drawImage(plano.canvas, plano.folga + inicioPx, 0, primeiro, altura, destinoX, 0, primeiro, altura)
    if (primeiro < alvoLarg) {
      g.drawImage(plano.canvas, plano.folga, 0, alvoLarg - primeiro, altura, destinoX + primeiro, 0, alvoLarg - primeiro, altura)
    }
    destinoX += alvoLarg
  })

  const hd = await paraBlob(saida, 'image/png')

  const escala = Math.min(1, LARGURA_PREVIEW / largura)
  const miniatura = document.createElement('canvas')
  miniatura.width = Math.max(1, Math.round(largura * escala))
  miniatura.height = Math.max(1, Math.round(altura * escala))
  const gm = miniatura.getContext('2d')
  if (!gm) throw new Error('Canvas 2D indisponível')
  gm.fillStyle = '#ffffff'
  gm.fillRect(0, 0, miniatura.width, miniatura.height)
  gm.drawImage(saida, 0, 0, miniatura.width, miniatura.height)
  const preview = await paraBlob(miniatura, 'image/jpeg', 0.85)

  return { hd, preview, largura, altura, reduzida }
}

/** Estado do editor para o `designJson` do pedido. Sem blob URLs: elas não existem fora do aparelho. */
export function designDoEditor(
  p: { modo: string; impressos: ElementoArte[]; fundo: Fundo | null; observacoes: string },
  produto: string,
) {
  const meta = (i: { nome: string; largura: number; altura: number }) => ({ nome: i.nome, largura: i.largura, altura: i.altura })
  return {
    versao: 1,
    produto,
    modo: p.modo,
    fundo: p.fundo ? (p.fundo.tipo === 'cor' ? p.fundo : { tipo: 'imagem', imagem: meta(p.fundo.imagem) }) : null,
    elementos: p.impressos.map((el) => (el.tipo === 'imagem' ? { ...el, imagem: meta(el.imagem) } : el)),
    observacoes: p.observacoes,
  }
}
