import { enviarRascunho } from '../storage/enviarRascunho'
import { planejarImpressao } from './geometriaImpressao'
import { larguraLado, type ElementoArte, type Faixa, type Fundo, type Lado } from './personalizacao'
import { carregarFontes, desenharLado } from './projecaoCilindrica'

/*
 * Exportação da arte final em alta resolução (o arquivo que a Layne imprime).
 *
 * O tamanho vem da medida real do produto (mm a 300 dpi), sem cantos arredondados e SEM
 * espelhamento: o painel espelha na hora de montar o arquivo para a impressora.
 */

/*
 * Caixa máxima do PREVIEW (o arquivo exibido no painel e no acompanhamento), medida pelos maiores
 * usos. Largura: 800 px, a que as artes deitadas já tinham (as fichas mostram até ~680 px CSS).
 * Altura: 900 px cobre a arte em pé na ficha de produção em celular 3x (280 px CSS = 840) e na
 * ficha do pedido em tablet 2x (440 px CSS = 880). Antes só a largura era limitada, e uma arte em
 * pé saía com até 800 x 2400.
 */
const LARGURA_MAXIMA_PREVIEW = 800
const ALTURA_MAXIMA_PREVIEW = 900
const QUALIDADE_PREVIEW = 0.9
const LARGURA_MINIATURA = 240

export interface EntradaExportacao {
  faixa: Faixa
  lados: Lado[]
  elementos: ElementoArte[]
  fundo: Fundo | null
}

/** O que o painel precisa para montar a folha de impressão (vai no designJson). */
export interface ImpressaoArte {
  larguraMm: number
  alturaMm: number
  pecas: number
  espelhar: boolean
  tecnica: Faixa['impressao']['tecnica']
}

export interface ArteExportada {
  /** PNG em alta resolução (mestre da impressão). */
  hd: Blob
  /** Imagem pequena para as telas: WebP; onde não há, JPEG (arte opaca) ou PNG (com transparência). */
  preview: Blob
  /** Data URL pequena para a sacola. */
  miniatura: string
  largura: number
  altura: number
  /** True quando o limite do canvas obrigou a gerar abaixo de 300 dpi. */
  reduzida: boolean
  impressao: ImpressaoArte
}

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

/**
 * O preview em WebP. Onde o navegador não gera WebP (Safari, o `toBlob` entrega PNG), uma arte
 * sem transparência sai em JPEG, bem menor para foto; com transparência, fica o PNG.
 */
async function gerarPreview(canvas: HTMLCanvasElement, g: CanvasRenderingContext2D): Promise<Blob> {
  const blob = await paraBlob(canvas, 'image/webp', QUALIDADE_PREVIEW)
  if (blob.type === 'image/webp') return blob
  const { data } = g.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return blob
  return paraBlob(canvas, 'image/jpeg', QUALIDADE_PREVIEW)
}

export async function exportarArteHD({ faixa, lados, elementos, fundo }: EntradaExportacao): Promise<ArteExportada> {
  if (lados.length === 0) throw new Error('Nenhum lado para imprimir.')
  await carregarFontes()

  const urls = new Set<string>()
  for (const el of elementos) if (el.tipo === 'imagem') urls.add(el.imagem.url)
  if (fundo?.tipo === 'imagem') urls.add(fundo.imagem.url)
  const imagens = new Map<string, HTMLImageElement>()
  await Promise.all([...urls].map(async (u) => imagens.set(u, await carregarImagem(u))))

  const plano = planejarImpressao(faixa.impressao, lados)
  const { largura, altura, reduzida } = plano
  const K = altura / faixa.area.h

  const saida = document.createElement('canvas')
  saida.width = largura
  saida.height = altura
  const g = saida.getContext('2d')
  if (!g) throw new Error('Canvas 2D indisponível')

  const larguraPeca = largura / plano.pecas
  lados.forEach((lado, i) => {
    // A volta inteira e as peças preenchem a medida exata; frente e verso da caneca usam o próprio tamanho.
    const preencheTudo = lado === 'volta' || faixa.impressao.modo !== 'VOLTA'
    const larguraDoLado = preencheTudo ? larguraPeca : larguraLado(faixa, lado) * K
    desenharLado(g, {
      faixa,
      lado,
      x: plano.centros[i] - larguraDoLado / 2,
      largura: larguraDoLado,
      altura,
      K,
      elementos,
      fundo,
      imagem: (url) => imagens.get(url),
    })
  })

  const hd = await paraBlob(saida, 'image/png')

  const escala = Math.min(1, LARGURA_MAXIMA_PREVIEW / largura, ALTURA_MAXIMA_PREVIEW / altura)
  const miniatura = document.createElement('canvas')
  miniatura.width = Math.max(1, Math.round(largura * escala))
  miniatura.height = Math.max(1, Math.round(altura * escala))
  const gm = miniatura.getContext('2d')
  if (!gm) throw new Error('Canvas 2D indisponível')
  gm.imageSmoothingQuality = 'high'
  gm.drawImage(saida, 0, 0, miniatura.width, miniatura.height)
  const preview = await gerarPreview(miniatura, gm)

  // Versão pequena em data URL: fica no carrinho para a sacola mostrar a arte do cliente.
  const pequena = document.createElement('canvas')
  const reducao = Math.min(1, LARGURA_MINIATURA / miniatura.width)
  pequena.width = Math.max(1, Math.round(miniatura.width * reducao))
  pequena.height = Math.max(1, Math.round(miniatura.height * reducao))
  pequena.getContext('2d')?.drawImage(miniatura, 0, 0, pequena.width, pequena.height)

  const { tecnica, espelhar } = faixa.impressao
  return {
    hd,
    preview,
    // WebP mantém a transparência e pesa pouco; onde o navegador não gera WebP, sai PNG.
    miniatura: pequena.toDataURL('image/webp', 0.8),
    largura,
    altura,
    reduzida,
    impressao: { larguraMm: plano.larguraMm, alturaMm: plano.alturaMm, pecas: plano.pecas, espelhar, tecnica },
  }
}

/** Sobe ao R2 as imagens que o cliente enviou, como ele enviou (a Layne pode precisar delas). */
export async function enviarOriginais(elementos: ElementoArte[], fundo: Fundo | null) {
  const imagens = new Map(
    [...elementos.flatMap((el) => (el.tipo === 'imagem' ? [el.imagem] : [])), ...(fundo?.tipo === 'imagem' ? [fundo.imagem] : [])].map(
      (i) => [i.url, i],
    ),
  )
  return Promise.all(
    [...imagens.values()].map(async ({ url, largura, altura }) => {
      const arquivo = await (await fetch(url)).blob()
      return { chave: await enviarRascunho(arquivo), largura, altura }
    }),
  )
}

/** Estado do editor para o `designJson` do pedido. Sem blob URLs: elas não existem fora do aparelho. */
export function designDoEditor(
  p: { modo: string; impressos: ElementoArte[]; fundo: Fundo | null; observacoes: string },
  produto: string,
  impressao: ImpressaoArte,
) {
  const meta = (i: { nome: string; largura: number; altura: number }) => ({ nome: i.nome, largura: i.largura, altura: i.altura })
  return {
    versao: 1,
    produto,
    impressao,
    modo: p.modo,
    fundo: p.fundo ? (p.fundo.tipo === 'cor' ? p.fundo : { tipo: 'imagem', imagem: meta(p.fundo.imagem) }) : null,
    elementos: p.impressos.map((el) => (el.tipo === 'imagem' ? { ...el, imagem: meta(el.imagem) } : el)),
    observacoes: p.observacoes,
  }
}
