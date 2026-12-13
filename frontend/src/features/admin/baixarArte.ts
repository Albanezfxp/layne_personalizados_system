import { api } from '../../lib/api'
import { montarPdf, type PaginaPdf } from './pdf'
import { marcasDeCorte, posicoesNaPagina, type Folha, type Impressao } from './folhaImpressao'

/*
 * Download da arte final pela Layne, em PNG, JPEG ou PDF.
 *
 * O R2 guarda só o PNG em alta (300 dpi). O backend entrega uma URL assinada e a conversão para
 * JPEG e PDF é feita aqui no navegador, sem perda no PDF (pixels em Flate) e com JPEG de qualidade 95.
 * Exige CORS de GET no bucket para a origem do painel.
 */

export type FormatoArte = 'png' | 'jpeg' | 'pdf'

const DPI = 300

export interface UrlArte {
  url: string
  /** Só vem para o preview: segundos de validade, contados pelo servidor. */
  validaPorSegundos?: number
}

export function obterUrlArte(arteId: string): Promise<UrlArte> {
  return api<UrlArte>(`/art-files/${arteId}/download`)
}

async function baixarBlob(arteId: string): Promise<Blob> {
  const resposta = await fetch((await obterUrlArte(arteId)).url)
  if (!resposta.ok) throw new Error(`Não foi possível baixar a arte (${resposta.status}).`)
  return resposta.blob()
}

/** Imagem que o cliente enviou, sem nenhuma conversão. */
export async function baixarOriginal(arteId: string, nome: string): Promise<void> {
  salvar(await baixarBlob(arteId), nome)
}

interface Recorte {
  /** Parte da imagem (peça) usada. */
  x: number
  largura: number
  espelhar?: boolean
  /** JPEG e PDF não têm transparência: fundo branco. */
  fundoBranco?: boolean
}

function desenhar(bitmap: ImageBitmap, { x, largura, espelhar, fundoBranco }: Recorte) {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = bitmap.height
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Canvas 2D indisponível')
  if (fundoBranco) {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, canvas.width, canvas.height)
  }
  if (espelhar) {
    g.translate(canvas.width, 0)
    g.scale(-1, 1)
  }
  g.drawImage(bitmap, x, 0, largura, bitmap.height, 0, 0, largura, bitmap.height)
  return { canvas, g }
}

const paraBlob = (canvas: HTMLCanvasElement, tipo: string, qualidade?: number) =>
  new Promise<Blob>((ok, erro) =>
    canvas.toBlob((b) => (b ? ok(b) : erro(new Error('Falha ao gerar a imagem.'))), tipo, qualidade),
  )

export async function baixarArte(arteId: string, formato: FormatoArte, nomeBase: string, espelhar = false): Promise<void> {
  const png = await baixarBlob(arteId)
  const nome = espelhar ? `${nomeBase}-espelhado` : nomeBase

  if (formato === 'png' && !espelhar) return salvar(png, `${nome}.png`)

  const bitmap = await createImageBitmap(png)
  const { canvas, g } = desenhar(bitmap, { x: 0, largura: bitmap.width, espelhar, fundoBranco: formato !== 'png' })

  if (formato === 'png') return salvar(await paraBlob(canvas, 'image/png'), `${nome}.png`)
  if (formato === 'jpeg') return salvar(await paraBlob(canvas, 'image/jpeg', 0.95), `${nome}.jpg`)

  // Página do tamanho da própria arte, a 300 dpi.
  const mm = (px: number) => (px / DPI) * 25.4
  const [largura, altura] = [mm(canvas.width), mm(canvas.height)]
  const pagina: PaginaPdf = { largura, altura, imagens: [{ imagem: 0, x: 0, y: 0, largura, altura }] }
  salvar(await montarPdf([g.getImageData(0, 0, canvas.width, canvas.height)], [pagina]), `${nome}.pdf`)
}

/** Preto puro para gravação a laser: o que é claro vira branco (não grava). */
function paraPretoEBranco({ data }: ImageData) {
  for (let i = 0; i < data.length; i += 4) {
    const luz = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    data[i] = data[i + 1] = data[i + 2] = luz < 160 ? 0 : 255
  }
}

export interface PedidoDeFolha {
  impressao: Impressao
  folha: Folha
  copias: number
  monocromatico: boolean
  legenda: string
  nomeBase: string
}

/** PDF pronto para a impressora: A4/A3, tamanho real, espelhado e repetido pela quantidade. */
export async function baixarFolhaImpressao(arteId: string, pedido: PedidoDeFolha): Promise<void> {
  const { impressao, folha, copias, monocromatico, legenda, nomeBase } = pedido
  const bitmap = await createImageBitmap(await baixarBlob(arteId))
  const larguraPeca = Math.floor(bitmap.width / impressao.pecas)
  // Laser grava a peça direto: não passa por transferência, então não espelha.
  const espelhar = impressao.espelhar && !monocromatico

  const pecas = Array.from({ length: impressao.pecas }, (_, i) => {
    const { canvas, g } = desenhar(bitmap, { x: i * larguraPeca, largura: larguraPeca, espelhar, fundoBranco: true })
    const dados = g.getImageData(0, 0, canvas.width, canvas.height)
    if (monocromatico) paraPretoEBranco(dados)
    return dados
  })

  const posicoes = posicoesNaPagina(folha, impressao.larguraMm, impressao.alturaMm)
  const paginas: PaginaPdf[] = Array.from({ length: folha.paginas }, (_, p) => {
    const usadas = posicoes.slice(0, Math.min(posicoes.length, copias - p * posicoes.length))
    return {
      largura: folha.larguraMm,
      altura: folha.alturaMm,
      // Cópias alternam as peças (frente, verso, frente, verso…).
      imagens: usadas.map((pos, i) => ({ imagem: (p * posicoes.length + i) % impressao.pecas, ...pos })),
      linhas: marcasDeCorte(usadas),
      texto: `${legenda} · ${espelhar ? 'ESPELHADO' : 'SEM ESPELHO'} · imprimir em 100% · pag. ${p + 1}/${folha.paginas}`,
    }
  })

  const sufixo = `${folha.papel}${monocromatico ? '-laser' : ''}`
  salvar(await montarPdf(pecas, paginas), `${nomeBase}-impressora-${sufixo}.pdf`)
}

function salvar(blob: Blob, nome: string) {
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = nome
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 10_000)
}
