/*
 * Gerador de PDF mínimo: páginas em milímetros com imagens RGB sem perda (Flate), linhas finas
 * (marcas de corte) e uma linha de texto. Cada imagem é gravada uma vez e pode se repetir.
 */

export interface ImagemNaPagina {
  /** Índice da imagem na lista passada a montarPdf. */
  imagem: number
  /** Canto superior esquerdo e tamanho na folha, em mm (já considerando o giro). */
  x: number
  y: number
  largura: number
  altura: number
  /** Gira a imagem 90° no sentido anti-horário. */
  girar?: boolean
}

export interface PaginaPdf {
  largura: number
  altura: number
  imagens: ImagemNaPagina[]
  linhas?: Array<[number, number, number, number]>
  /** Legenda pequena no rodapé. */
  texto?: string
}

const PONTOS_POR_MM = 72 / 25.4
const pt = (mm: number) => (mm * PONTOS_POR_MM).toFixed(3)

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const fluxo = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(fluxo).arrayBuffer())
}

/** WinAnsi cobre os acentos do português; o que ficar de fora vira "?". */
function bytesLatin1(texto: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(texto, (c) => (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63))
}

const escapar = (texto: string) => texto.replace(/[\\()]/g, '\\$&')

function conteudoDaPagina(p: PaginaPdf): string {
  const comandos: string[] = []
  for (const i of p.imagens) {
    // O PDF mede a partir de baixo.
    const y = p.altura - i.y - i.altura
    const matriz = i.girar
      ? `0 ${pt(i.altura)} -${pt(i.largura)} 0 ${pt(i.x + i.largura)} ${pt(y)}`
      : `${pt(i.largura)} 0 0 ${pt(i.altura)} ${pt(i.x)} ${pt(y)}`
    comandos.push(`q ${matriz} cm /Im${i.imagem} Do Q`)
  }
  if (p.linhas?.length) {
    comandos.push('q 0.25 w 0.4 G')
    for (const [x1, y1, x2, y2] of p.linhas) {
      comandos.push(`${pt(x1)} ${pt(p.altura - y1)} m ${pt(x2)} ${pt(p.altura - y2)} l S`)
    }
    comandos.push('Q')
  }
  if (p.texto) comandos.push(`BT /F1 6 Tf 0.35 g ${pt(5)} ${pt(1.2)} Td (${escapar(p.texto)}) Tj ET`)
  return comandos.join('\n')
}

export async function montarPdf(imagens: ImageData[], paginas: PaginaPdf[]): Promise<Blob> {
  const partes: Uint8Array[] = []
  const posicoes: number[] = []
  let tamanho = 0
  const juntar = (p: Uint8Array | string) => {
    const bytes = typeof p === 'string' ? bytesLatin1(p) : p
    partes.push(bytes)
    tamanho += bytes.length
  }
  const objeto = (n: number, corpo: string) => {
    posicoes[n] = tamanho
    juntar(`${n} 0 obj\n${corpo}\nendobj\n`)
  }

  // 1 catálogo, 2 páginas, 3 fonte, depois as imagens e, para cada página, (página, conteúdo).
  const numeroImagem = (i: number) => 4 + i
  const numeroPagina = (p: number) => 4 + imagens.length + p * 2
  const recursos = `<< /Font << /F1 3 0 R >> /XObject << ${imagens.map((_, i) => `/Im${i} ${numeroImagem(i)} 0 R`).join(' ')} >> >>`

  juntar('%PDF-1.4\n')
  // PrintScaling None: o leitor sugere imprimir em tamanho real.
  objeto(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>')
  objeto(2, `<< /Type /Pages /Kids [${paginas.map((_, p) => `${numeroPagina(p)} 0 R`).join(' ')}] /Count ${paginas.length} >>`)
  objeto(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')

  for (const [i, { width, height, data }] of imagens.entries()) {
    const rgb = new Uint8Array(width * height * 3)
    for (let de = 0, para = 0; de < data.length; de += 4, para += 3) {
      rgb[para] = data[de]
      rgb[para + 1] = data[de + 1]
      rgb[para + 2] = data[de + 2]
    }
    const comprimido = await deflate(rgb)
    posicoes[numeroImagem(i)] = tamanho
    juntar(
      `${numeroImagem(i)} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${comprimido.length} >>\nstream\n`,
    )
    juntar(comprimido)
    juntar('\nendstream\nendobj\n')
  }

  for (const [p, pagina] of paginas.entries()) {
    const n = numeroPagina(p)
    objeto(
      n,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(pagina.largura)} ${pt(pagina.altura)}] /Resources ${recursos} /Contents ${n + 1} 0 R >>`,
    )
    const conteudo = conteudoDaPagina(pagina)
    objeto(n + 1, `<< /Length ${bytesLatin1(conteudo).length} >>\nstream\n${conteudo}\nendstream`)
  }

  const total = numeroPagina(paginas.length)
  const inicioXref = tamanho
  let xref = `xref\n0 ${total}\n0000000000 65535 f \n`
  for (let n = 1; n < total; n++) xref += `${String(posicoes[n]).padStart(10, '0')} 00000 n \n`
  juntar(`${xref}trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`)

  return new Blob(partes as BlobPart[], { type: 'application/pdf' })
}
