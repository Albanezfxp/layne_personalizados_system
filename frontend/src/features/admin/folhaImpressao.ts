/*
 * Montagem da folha de impressão (A4 ou A3): qual papel, quantas cópias por página e onde cada
 * uma fica. Contas puras em milímetros, com a origem no canto superior esquerdo.
 */

export interface Impressao {
  /** Medida real de uma peça. */
  larguraMm: number
  alturaMm: number
  /** Peças lado a lado no arquivo (frente e verso = 2). */
  pecas: number
  espelhar: boolean
  tecnica: 'SUBLIMACAO' | 'DTF' | 'LASER'
}

export interface Folha {
  papel: 'A4' | 'A3'
  paisagem: boolean
  larguraMm: number
  alturaMm: number
  /** A arte entra girada 90° para aproveitar melhor o papel. */
  girar: boolean
  colunas: number
  linhas: number
  paginas: number
}

export interface Retangulo {
  x: number
  y: number
  largura: number
  altura: number
  girar?: boolean
}

export type Linha = [x1: number, y1: number, x2: number, y2: number]

const PAPEIS = [
  { papel: 'A4', largura: 210, altura: 297 },
  { papel: 'A3', largura: 297, altura: 420 },
] as const

/** Margem mínima da folha (área que as impressoras não alcançam). */
export const MARGEM_MM = 4
/** Espaço entre cópias, para as marcas de corte. */
export const ESPACO_MM = 5

function quantasCabem(espaco: number, peca: number) {
  return Math.max(0, Math.floor((espaco - 2 * MARGEM_MM + ESPACO_MM) / (peca + ESPACO_MM)))
}

/**
 * Menor papel em que a peça cabe; dentro dele, a orientação com mais cópias por página
 * (no empate, folha em pé e arte sem girar). Null quando não cabe nem em A3.
 */
export function escolherFolha(larguraMm: number, alturaMm: number, copias: number): Folha | null {
  for (const { papel, largura, altura } of PAPEIS) {
    let melhor: Omit<Folha, 'paginas'> | null = null
    for (const paisagem of [false, true]) {
      for (const girar of [false, true]) {
        const [folhaL, folhaA] = paisagem ? [altura, largura] : [largura, altura]
        const [pecaL, pecaA] = girar ? [alturaMm, larguraMm] : [larguraMm, alturaMm]
        const colunas = quantasCabem(folhaL, pecaL)
        const linhas = quantasCabem(folhaA, pecaA)
        if (colunas * linhas > (melhor ? melhor.colunas * melhor.linhas : 0)) {
          melhor = { papel, paisagem, larguraMm: folhaL, alturaMm: folhaA, girar, colunas, linhas }
        }
      }
    }
    if (melhor) return { ...melhor, paginas: Math.ceil(copias / (melhor.colunas * melhor.linhas)) }
  }
  return null
}

/** Posições das cópias numa página, com o conjunto centralizado na folha. */
export function posicoesNaPagina(folha: Folha, larguraMm: number, alturaMm: number): Retangulo[] {
  const [largura, altura] = folha.girar ? [alturaMm, larguraMm] : [larguraMm, alturaMm]
  const x0 = (folha.larguraMm - (folha.colunas * (largura + ESPACO_MM) - ESPACO_MM)) / 2
  const y0 = (folha.alturaMm - (folha.linhas * (altura + ESPACO_MM) - ESPACO_MM)) / 2
  return Array.from({ length: folha.colunas * folha.linhas }, (_, i) => ({
    x: x0 + (i % folha.colunas) * (largura + ESPACO_MM),
    y: y0 + Math.floor(i / folha.colunas) * (altura + ESPACO_MM),
    largura,
    altura,
    girar: folha.girar,
  }))
}

/** Marcas de corte do lado de fora de cada canto: nunca entram na área da arte. */
export function marcasDeCorte(pecas: Retangulo[]): Linha[] {
  const afasta = 0.5
  const comprimento = 2
  return pecas.flatMap(({ x, y, largura, altura }) =>
    [
      [x, y, -1, -1],
      [x + largura, y, 1, -1],
      [x, y + altura, -1, 1],
      [x + largura, y + altura, 1, 1],
    ].flatMap(([cx, cy, dx, dy]): Linha[] => [
      [cx + dx * afasta, cy, cx + dx * (afasta + comprimento), cy],
      [cx, cy + dy * afasta, cx, cy + dy * (afasta + comprimento)],
    ]),
  )
}

/** Lê do `designJson` do pedido o que é preciso para imprimir. Pedidos antigos não têm: null. */
export function lerImpressao(designJson: unknown): Impressao | null {
  const i = (designJson as { impressao?: Partial<Impressao> } | null | undefined)?.impressao
  // O designJson vem do navegador do cliente: confere antes de usar.
  const medida = (v: unknown): v is number => typeof v === 'number' && v > 0 && v <= 2000
  if (!i || !medida(i.larguraMm) || !medida(i.alturaMm)) return null
  if (i.pecas !== 1 && i.pecas !== 2) return null
  const tecnica = i.tecnica === 'DTF' || i.tecnica === 'LASER' ? i.tecnica : 'SUBLIMACAO'
  return { larguraMm: i.larguraMm, alturaMm: i.alturaMm, pecas: i.pecas, espelhar: i.espelhar !== false, tecnica }
}
