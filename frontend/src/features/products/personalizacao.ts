import type { EspecImpressao, TipoArte } from '../../types/produto'
import { arteBase } from './modelosCaneca'
import type { Area } from './areasImpressao'
import type { ImagemPrevia } from './usePersonalizacaoRapida'

/*
 * Modelo da personalização da página do produto.
 *
 * A arte é pensada como uma FAIXA que dá a volta no produto (coordenada `u`, em unidades do
 * SVG de 160 x 160 do ProdutoArte). u = 0 é o centro da frente; u = C/2 é o centro do verso;
 * a alça fica em u = C/4. Cada elemento guarda a posição normalizada (0 a 1) dentro do lado
 * em que está, então o mesmo design vale para a prévia 3D, o editor plano e, mais adiante,
 * para gerar a imagem em alta resolução que a Layne baixa no painel.
 */

export type ModoImpressao = 'frente' | 'verso' | 'frente-verso' | 'volta'
export type Lado = 'frente' | 'verso' | 'volta'

export const MODOS: Array<{ id: ModoImpressao; rotulo: string; descricao: string }> = [
  { id: 'frente', rotulo: 'Frente', descricao: 'Só na frente' },
  { id: 'verso', rotulo: 'Verso', descricao: 'Só no verso' },
  { id: 'frente-verso', rotulo: 'Frente e verso', descricao: 'Uma arte em cada lado' },
  { id: 'volta', rotulo: '360°', descricao: 'Uma arte que dá a volta inteira' },
]

/** Modos que fazem sentido para o produto (um azulejo não tem verso, um copo não tem 360°). */
export function modosDisponiveis(impressao: EspecImpressao): ModoImpressao[] {
  if (impressao.modo === 'VOLTA') return MODOS.map((m) => m.id)
  if (impressao.modo === 'FRENTE_VERSO') return ['frente', 'verso', 'frente-verso']
  return ['frente']
}

export const ROTULO_LADO: Record<Lado, string> = { frente: 'Frente', verso: 'Verso', volta: '360°' }

export function ladosDoModo(modo: ModoImpressao): Lado[] {
  if (modo === 'frente-verso') return ['frente', 'verso']
  return [modo]
}

export type FonteId = 'montserrat' | 'nunito' | 'serifa'

export const FONTES: Array<{ id: FonteId; nome: string; familia: string; peso: number }> = [
  { id: 'montserrat', nome: 'Montserrat', familia: 'var(--fonte-titulo)', peso: 800 },
  { id: 'nunito', nome: 'Nunito Sans', familia: 'var(--fonte-corpo)', peso: 700 },
  { id: 'serifa', nome: 'Clássica', familia: "Georgia, 'Times New Roman', serif", peso: 700 },
]

export function fonteDe(id: FonteId) {
  return FONTES.find((f) => f.id === id) ?? FONTES[0]
}

export const LIMITE_TEXTO_ELEMENTO = 40
/** Tamanho com que cada tipo de elemento nasce (e volta ao clicar em "Redefinir"), em múltiplos do padrão. */
export const ESCALA_INICIAL = { texto: 0.7, imagem: 1 } as const

/** Menor tamanho que o controle permite, em fração da área de impressão (5%). */
export const TAMANHO_MIN_FRACAO = 0.05

/** Fundo que cobre toda a área de impressão (cor lisa ou imagem) em cada lado impresso. */
export type Fundo = { tipo: 'cor'; cor: string } | { tipo: 'imagem'; imagem: ImagemPrevia }

interface ElementoBase {
  id: string
  lado: Lado
  /** Centro do elemento dentro do lado (0 a 1). */
  x: number
  y: number
  /** Multiplica o tamanho padrão (relativo à altura da área de impressão). */
  escala: number
  /** Graus, sentido horário. */
  rotacao: number
}

export interface ElementoTexto extends ElementoBase {
  tipo: 'texto'
  texto: string
  fonte: FonteId
  cor: string
}

export interface ElementoImagem extends ElementoBase {
  tipo: 'imagem'
  imagem: ImagemPrevia
}

export type ElementoArte = ElementoTexto | ElementoImagem

/* ---------- Geometria ---------- */

/** Medidas da faixa de um produto, derivadas da área de impressão da frente. */
export interface Faixa {
  /** Tamanho do viewBox do desenho do produto. */
  largura: number
  altura: number
  /** Desenho próprio da prévia 3D (caneca do layout) ou a silhueta do catálogo (ProdutoArte). */
  detalhado: boolean
  /** Área de impressão de um lado (frente ou verso). */
  area: Area
  /** Centro horizontal do corpo do produto na tela. */
  centroX: number
  /** Raio do cilindro (SVG). */
  raio: number
  /** Circunferência: comprimento total da faixa. */
  circunferencia: number
  /** Largura imprimível na volta inteira (desconta a região da alça). */
  larguraVolta: number
  /** Medida real e modo de impressão do produto. */
  impressao: EspecImpressao
  /** Peça plana (azulejo): sem curvatura nem giro. */
  plana: boolean
}

/** Caneca da prévia 3D, com as medidas do layout V1 (viewBox 400 x 420). */
const CANECA_3D = { largura: 400, altura: 420, area: { x: 102, y: 124, w: 176, h: 200 }, centroX: 190, raio: 120 }

/** Raio "infinito" das peças planas: o cilindro vira, na prática, um plano. */
const RAIO_PLANO = 100_000

/** Monta a faixa do produto: a caneca usa o desenho do layout; os demais, a silhueta do catálogo (160 x 160). */
export function criarFaixa(tipo: TipoArte, areaCatalogo: Area, impressao: EspecImpressao): Faixa {
  const plana = impressao.modo === 'PECA_INTEIRA'
  const base =
    arteBase(tipo) === 'caneca'
      ? { ...CANECA_3D, detalhado: true }
      : {
          largura: 160,
          altura: 160,
          area: areaCatalogo,
          centroX: areaCatalogo.x + areaCatalogo.w / 2,
          raio: plana ? RAIO_PLANO : areaCatalogo.w * 0.75,
          detalhado: false,
        }
  const circunferencia = 2 * Math.PI * base.raio
  // A volta inteira segue a proporção da área real (ex.: 21 x 9,7 cm).
  const larguraVolta =
    impressao.modo === 'VOLTA'
      ? Math.min(circunferencia * 0.95, (base.area.h * impressao.larguraMm) / impressao.alturaMm)
      : base.area.w
  return { ...base, circunferencia, larguraVolta, impressao, plana }
}

/* ---------- Resolução ---------- */

export const DPI_IDEAL = 300
export const DPI_MINIMO = 150

export function mmParaPx(mm: number, dpi = DPI_IDEAL): number {
  return Math.round((mm / 25.4) * dpi)
}

export interface RecomendacaoImagem {
  larguraCm: number
  alturaCm: number
  /** Tamanho ideal (300 dpi). */
  larguraPx: number
  alturaPx: number
  /** Piso aceitável (150 dpi): abaixo disso a arte tende a sair borrada. */
  minLarguraPx: number
  minAlturaPx: number
  proporcao: string
}

/** Tamanho de imagem recomendado para cobrir a volta inteira (360°), conforme a área do produto. */
export function recomendacaoVolta({ impressao }: Faixa): RecomendacaoImagem {
  const { larguraMm, alturaMm } = impressao
  const proporcao = Math.round((larguraMm / alturaMm) * 10) / 10
  return {
    larguraCm: larguraMm / 10,
    alturaCm: alturaMm / 10,
    larguraPx: mmParaPx(larguraMm),
    alturaPx: mmParaPx(alturaMm),
    minLarguraPx: mmParaPx(larguraMm, DPI_MINIMO),
    minAlturaPx: mmParaPx(alturaMm, DPI_MINIMO),
    proporcao: `${String(proporcao).replace('.', ',')}:1`,
  }
}

/** Largura de um lado na faixa. */
export function larguraLado(faixa: Faixa, lado: Lado): number {
  return lado === 'volta' ? faixa.larguraVolta : faixa.area.w
}

/** Centro do lado na faixa (a volta inteira fica centrada no lado oposto à alça). */
export function centroLado(faixa: Faixa, lado: Lado): number {
  if (lado === 'frente') return 0
  if (lado === 'verso') return faixa.circunferencia / 2
  return -faixa.circunferencia / 4
}

/** Posição normalizada dentro de um lado → coordenada u na faixa. */
export function paraFaixa(faixa: Faixa, lado: Lado, x: number): number {
  return centroLado(faixa, lado) + (x - 0.5) * larguraLado(faixa, lado)
}

function modulo(valor: number, base: number): number {
  return ((valor % base) + base) % base
}

/** Converte a posição de um elemento para outro lado preservando o ponto na faixa. */
function converterX(faixa: Faixa, de: Lado, para: Lado, x: number): number {
  const u = paraFaixa(faixa, de, x)
  const centro = centroLado(faixa, para)
  // Menor distância na volta: o elemento não "pula" para o outro lado do produto.
  const delta = modulo(u - centro + faixa.circunferencia / 2, faixa.circunferencia) - faixa.circunferencia / 2
  return limitarUnidade(0.5 + delta / larguraLado(faixa, para))
}

function limitarUnidade(valor: number): number {
  return Math.min(1, Math.max(0, valor))
}

/**
 * Ajusta os elementos ao trocar o modo de impressão.
 * - Entrando na volta inteira: frente e verso viram trechos da mesma faixa.
 * - Saindo da volta inteira: cada elemento vai para o lado mais próximo.
 * Elementos num lado que deixou de ser impresso continuam guardados (a interface avisa).
 */
export function adaptarAoModo(faixa: Faixa, elementos: ElementoArte[], modo: ModoImpressao): ElementoArte[] {
  return elementos.map((el) => {
    if (modo === 'volta') {
      if (el.lado === 'volta') return el
      return { ...el, lado: 'volta', x: converterX(faixa, el.lado, 'volta', el.x) }
    }
    if (el.lado !== 'volta') return el
    const u = paraFaixa(faixa, 'volta', el.x)
    const distFrente = Math.abs(modulo(u + faixa.circunferencia / 2, faixa.circunferencia) - faixa.circunferencia / 2)
    const lado: Lado = distFrente <= faixa.circunferencia / 4 ? 'frente' : 'verso'
    return { ...el, lado, x: converterX(faixa, 'volta', lado, el.x) }
  })
}

/** Tamanho do elemento em unidades do SVG (relativo à altura da área, igual em qualquer lado). */
export function tamanhoElemento(el: ElementoArte, alturaArea: number): { w: number; h: number; fonte?: number } {
  if (el.tipo === 'texto') {
    // 0,15 da altura: o "Ana Clara" do layout (30 px numa área de 200 px).
    const fonte = alturaArea * 0.15 * el.escala
    const caracteres = Math.max(1, el.texto.trim().length)
    return { w: caracteres * fonte * 0.6, h: fonte * 1.25, fonte }
  }
  // 0,4 da altura: o coração do layout (≈ 80 px numa área de 200 px).
  const h = alturaArea * 0.4 * el.escala
  const proporcao = el.imagem.largura / Math.max(1, el.imagem.altura)
  return { w: h * proporcao, h }
}

/**
 * Escala em que o elemento preenche 100% da área de impressão do lado: é o teto do controle de tamanho.
 * - Imagem: COBRE a área inteira (a parte que passar das bordas é cortada na impressão).
 * - Texto: ocupa toda a largura (ou altura) sem passar da área.
 */
export function escalaCheia(el: ElementoArte, faixa: Faixa): number {
  const base = tamanhoElemento({ ...el, escala: 1 } as ElementoArte, faixa.area.h)
  const encaixaLargura = larguraLado(faixa, el.lado) / base.w
  const encaixaAltura = faixa.area.h / base.h
  return el.tipo === 'imagem' ? Math.max(encaixaLargura, encaixaAltura) : Math.min(encaixaLargura, encaixaAltura)
}

/**
 * Largura (px) que a imagem precisa ter para sair nítida no tamanho em que está:
 * 150 dpi sobre a medida impressa dela, e não sobre a área inteira.
 */
export function larguraMinimaElemento(el: ElementoImagem, faixa: Faixa): number {
  const mmPorUnidade = faixa.impressao.alturaMm / faixa.area.h
  return mmParaPx(tamanhoElemento(el, faixa.area.h).w * mmPorUnidade, DPI_MINIMO)
}

export function imagemBorrada(el: ElementoImagem, faixa: Faixa): boolean {
  return el.imagem.largura < larguraMinimaElemento(el, faixa)
}

/** O fundo cobre a área de cada lado impresso: os dois eixos precisam ter pixels suficientes. */
export function fundoBorrado(imagem: ImagemPrevia, faixa: Faixa, lados: Lado[]): boolean {
  const { larguraMm, alturaMm, modo } = faixa.impressao
  return lados.some((lado) => {
    // Mesma medida da exportação: só frente e verso da caneca ocupam menos que a peça inteira.
    const larguraDoLadoMm = lado === 'volta' || modo !== 'VOLTA' ? larguraMm : (faixa.area.w / faixa.area.h) * alturaMm
    return imagem.largura < mmParaPx(larguraDoLadoMm, DPI_MINIMO) || imagem.altura < mmParaPx(alturaMm, DPI_MINIMO)
  })
}

/** O elemento tem conteúdo de verdade (texto vazio não conta). */
export function temConteudo(el: ElementoArte): boolean {
  return el.tipo === 'imagem' || el.texto.trim() !== ''
}

export function descreverElemento(el: ElementoArte): string {
  if (el.tipo === 'imagem') return el.imagem.nome
  const texto = el.texto.trim()
  return texto ? `“${texto}”` : 'Texto vazio'
}

/* ---------- Ângulo da prévia 3D ---------- */

export function normalizarAngulo(graus: number): number {
  return ((graus % 360) + 360) % 360
}

/** Lado que está de frente para quem olha (0° = frente, 180° = verso). */
export function ladoVisivel(angulo: number): 'frente' | 'verso' {
  return Math.cos((angulo * Math.PI) / 180) >= 0 ? 'frente' : 'verso'
}
