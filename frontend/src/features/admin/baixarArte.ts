import { api } from '../../lib/api'

/*
 * Download da arte final pela Layne, em PNG, JPEG ou PDF.
 *
 * O R2 guarda só o PNG em alta (300 dpi). O backend entrega uma URL assinada e a conversão para
 * JPEG e PDF é feita aqui no navegador, sem perda no PDF (pixels em Flate) e com JPEG de qualidade 95.
 * Exige CORS de GET no bucket para a origem do painel.
 */

export type FormatoArte = 'png' | 'jpeg' | 'pdf'

const DPI = 300

interface UrlDownload {
  url: string
}

export async function obterUrlArte(arteId: string): Promise<string> {
  const { url } = await api<UrlDownload>(`/art-files/${arteId}/download`)
  return url
}

export async function baixarArte(arteId: string, formato: FormatoArte, nomeBase: string): Promise<void> {
  const url = await obterUrlArte(arteId)
  const resposta = await fetch(url)
  if (!resposta.ok) throw new Error(`Não foi possível baixar a arte (${resposta.status}).`)
  const png = await resposta.blob()

  if (formato === 'png') return salvar(png, `${nomeBase}.png`)

  const bitmap = await createImageBitmap(png)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Canvas 2D indisponível')
  // JPEG e PDF não têm transparência: fundo branco.
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.drawImage(bitmap, 0, 0)

  if (formato === 'jpeg') {
    const jpeg = await new Promise<Blob>((ok, erro) =>
      canvas.toBlob((b) => (b ? ok(b) : erro(new Error('Falha ao gerar o JPEG.'))), 'image/jpeg', 0.95),
    )
    return salvar(jpeg, `${nomeBase}.jpg`)
  }

  const dados = g.getImageData(0, 0, canvas.width, canvas.height)
  salvar(await montarPdf(dados, DPI), `${nomeBase}.pdf`)
}

function salvar(blob: Blob, nome: string) {
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = nome
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 10_000)
}

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const fluxo = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(fluxo).arrayBuffer())
}

/** PDF de uma página no tamanho físico da arte (px a `dpi`), com a imagem sem perda. */
export async function montarPdf(imagem: ImageData, dpi: number): Promise<Blob> {
  const { width, height, data } = imagem
  const rgb = new Uint8Array(width * height * 3)
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    rgb[j] = data[i]
    rgb[j + 1] = data[i + 1]
    rgb[j + 2] = data[i + 2]
  }
  const comprimido = await deflate(rgb)

  const pontosL = ((width * 72) / dpi).toFixed(2)
  const pontosA = ((height * 72) / dpi).toFixed(2)
  const conteudo = `q ${pontosL} 0 0 ${pontosA} 0 0 cm /Im0 Do Q`
  const texto = new TextEncoder()

  const partes: Uint8Array[] = []
  const posicoes: number[] = []
  let tamanho = 0
  const juntar = (p: Uint8Array) => {
    partes.push(p)
    tamanho += p.length
  }
  const objeto = (n: number, corpo: string) => {
    posicoes[n] = tamanho
    juntar(texto.encode(`${n} 0 obj\n${corpo}\nendobj\n`))
  }

  juntar(texto.encode('%PDF-1.4\n'))
  objeto(1, '<< /Type /Catalog /Pages 2 0 R >>')
  objeto(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  objeto(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pontosL} ${pontosA}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`,
  )
  objeto(4, `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`)
  posicoes[5] = tamanho
  juntar(
    texto.encode(
      `5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${comprimido.length} >>\nstream\n`,
    ),
  )
  juntar(comprimido)
  juntar(texto.encode('\nendstream\nendobj\n'))

  const inicioXref = tamanho
  let xref = `xref\n0 6\n0000000000 65535 f \n`
  for (let n = 1; n <= 5; n++) xref += `${String(posicoes[n]).padStart(10, '0')} 00000 n \n`
  xref += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`
  juntar(texto.encode(xref))

  return new Blob(partes as BlobPart[], { type: 'application/pdf' })
}
