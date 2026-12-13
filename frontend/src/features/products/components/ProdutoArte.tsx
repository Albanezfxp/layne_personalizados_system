import { memo, useId, type ReactElement, type ReactNode } from 'react'
import type { CorProduto, EspecImpressao, TipoArte } from '../../../types/produto'
import { contraste, misturar } from '../../../utils/cor'
import { cx } from '../../../utils/texto'
import { AJUSTES_AUTOMATICOS, caixaEstampa, type AjustesEstampa, type Caixa } from '../layoutEstampa'
import { AREAS, areaDe, type Area } from '../areasImpressao'
import { TIPOS_ASSIMETRICOS } from '../parteAssimetrica'
import { corDoCorpo, corDoInterior } from '../modelosCaneca'
import styles from './ProdutoArte.module.css'

/*
 * Placeholders vetoriais dos produtos (sem imagens externas), em viewBox 160 x 160.
 * Serão trocados pelas fotos reais; a área de impressão marcada aqui antecipa o template do editor 2D.
 */

export type { Area }

/** Sombra no chão: [raio horizontal, centro vertical]. */
const SOMBRA: Record<TipoArte, [number, number]> = {
  caneca: [38, 131],
  'caneca-interior-cor': [38, 131],
  'caneca-coracao': [46, 131],
  'caneca-glitter': [38, 131],
  'caneca-magica': [38, 131],
  'caneca-casal': [56, 131],
  'caneca-chope': [32, 133],
  xicara: [46, 137],
  'xicara-cha': [54, 136],
  'copo-long': [24, 133],
  'copo-termico': [26, 132],
  'copo-twister': [26, 132],
  taca: [26, 133],
  squeeze: [26, 132],
  garrafa: [24, 134],
  caixa: [48, 131],
  carregador: [40, 131],
  'carregador-inducao': [46, 127],
  capinha: [34, 135],
  azulejo: [58, 144],
}

const TRANSLUCIDOS = new Set<TipoArte>(['copo-long', 'copo-twister', 'taca'])

/* Cores fixas da ilustração (material), não da interface. */
const BRANCO = '#FFFFFF'
const PRETO = '#000000'
const GRAFITE = '#3D3D3D'
const ROSA_LOGO = '#F4274F'
const FUNDO_CARD = '#F4F4F4'
const ACO = '#C9CDD2'
const ACO_ESCURO = '#9AA0A6'

const CONTORNO = { stroke: 'currentColor', strokeOpacity: 0.22, strokeWidth: 1.25 } as const

interface Paleta {
  base: string
  sombra: string
  interior: string
  tampa: string
  claro: string
  opacidade: number
  /** Cor escolhida (nos modelos de alça e interior de cor, é a cor da alça). */
  detalhe: string
  /** Cor do esmalte de dentro da caneca. */
  corInterior: string
}

function criarPaleta(tipo: TipoArte, cor: CorProduto): Paleta {
  // Cor translúcida (ex.: capinha transparente) também vale em silhuetas que costumam ser opacas.
  const translucido = TRANSLUCIDOS.has(tipo) || cor.translucida === true
  const base = corDoCorpo(tipo, cor.hex)
  return {
    base,
    sombra: misturar(base, PRETO, 0.18),
    interior: misturar(base, PRETO, 0.34),
    tampa: misturar(base, PRETO, 0.5),
    claro: misturar(base, BRANCO, 0.4),
    opacidade: translucido ? (cor.translucida ? 0.9 : 0.8) : 1,
    detalhe: cor.hex,
    corInterior: corDoInterior(tipo, cor.hex),
  }
}

/** Referências `url(#...)` dos gradientes de uma instância da arte. */
interface Tintas {
  corpo: string
  borda: string
  interior: string
  brilho: string
  tampa: string
  metal: string
  grafite: string
  laco: string
  chao: string
  sombreado: string
  /** Filtro que pontilha de glitter o que for desenhado com ele. */
  glitter: string
}

function criarTintas(id: string): Tintas {
  const u = (nome: string) => `url(#${id}-${nome})`
  return {
    corpo: u('corpo'),
    borda: u('borda'),
    interior: u('interior'),
    brilho: u('brilho'),
    tampa: u('tampa'),
    metal: u('metal'),
    grafite: u('grafite'),
    laco: u('laco'),
    chao: u('chao'),
    sombreado: u('sombreado'),
    glitter: u('glitter'),
  }
}

const HORIZONTAL = { x1: 0, y1: 0, x2: 1, y2: 0 } as const
const VERTICAL = { x1: 0, y1: 0, x2: 0, y2: 1 } as const

/*
 * As paradas dos gradientes não dependem da instância (só o id do gradiente depende), então são
 * criadas uma vez e reaproveitadas: as do cilindro, uma vez por cor; as demais, constantes.
 */
const paradasPorCor = new Map<string, ReactElement>()

function paradasCilindro(cor: string): ReactElement {
  let paradas = paradasPorCor.get(cor)
  if (!paradas) {
    paradas = (
      <>
        <stop offset="0" stopColor={misturar(cor, PRETO, 0.16)} />
        <stop offset="0.12" stopColor={misturar(cor, PRETO, 0.04)} />
        <stop offset="0.3" stopColor={misturar(cor, BRANCO, 0.09)} />
        <stop offset="0.55" stopColor={cor} />
        <stop offset="0.86" stopColor={misturar(cor, PRETO, 0.07)} />
        <stop offset="1" stopColor={misturar(cor, PRETO, 0.18)} />
      </>
    )
    paradasPorCor.set(cor, paradas)
  }
  return paradas
}

const PARADAS_METAL = (
  <>
    <stop offset="0" stopColor={ACO_ESCURO} />
    <stop offset="0.25" stopColor="#F1F3F5" />
    <stop offset="0.5" stopColor={ACO} />
    <stop offset="0.72" stopColor="#E4E7EA" />
    <stop offset="1" stopColor={ACO_ESCURO} />
  </>
)

const PARADAS_BRILHO = (
  <>
    <stop offset="0" stopColor={BRANCO} stopOpacity="0" />
    <stop offset="0.14" stopColor={BRANCO} stopOpacity="0.3" />
    <stop offset="0.7" stopColor={BRANCO} stopOpacity="0.18" />
    <stop offset="1" stopColor={BRANCO} stopOpacity="0" />
  </>
)

const PARADAS_CHAO = (
  <>
    <stop offset="0" stopColor="currentColor" stopOpacity="0.24" />
    <stop offset="0.6" stopColor="currentColor" stopOpacity="0.1" />
    <stop offset="1" stopColor="currentColor" stopOpacity="0" />
  </>
)

const PARADAS_SOMBREADO = (
  <>
    <stop offset="0" stopColor={PRETO} stopOpacity="0.16" />
    <stop offset="0.22" stopColor={PRETO} stopOpacity="0" />
    <stop offset="0.75" stopColor={PRETO} stopOpacity="0" />
    <stop offset="1" stopColor={PRETO} stopOpacity="0.2" />
  </>
)

/** Luz vindo da esquerda: borda escura, reflexo a ~30%, sombra própria à direita. */
function Cilindro({ id, cor }: { id: string; cor: string }) {
  return (
    <linearGradient id={id} {...HORIZONTAL}>
      {paradasCilindro(cor)}
    </linearGradient>
  )
}

function Gradientes({ id, p }: { id: string; p: Paleta }) {
  return (
    <defs>
      <Cilindro id={`${id}-corpo`} cor={p.base} />
      <Cilindro id={`${id}-borda`} cor={misturar(p.base, BRANCO, 0.12)} />
      <Cilindro id={`${id}-tampa`} cor={p.tampa} />
      <Cilindro id={`${id}-grafite`} cor={GRAFITE} />
      <Cilindro id={`${id}-laco`} cor={ROSA_LOGO} />
      <linearGradient id={`${id}-metal`} {...HORIZONTAL}>
        {PARADAS_METAL}
      </linearGradient>
      <linearGradient id={`${id}-interior`} {...VERTICAL}>
        <stop offset="0" stopColor={misturar(p.corInterior, PRETO, 0.2)} />
        <stop offset="1" stopColor={misturar(p.corInterior, PRETO, 0.5)} />
      </linearGradient>
      <FiltroGlitter id={`${id}-glitter`} frequencia={FREQUENCIA_GLITTER} />
      <linearGradient id={`${id}-brilho`} {...VERTICAL}>
        {PARADAS_BRILHO}
      </linearGradient>
      <radialGradient id={`${id}-chao`}>{PARADAS_CHAO}</radialGradient>
      {/* Escurece as laterais da estampa para ela "acompanhar" a curvatura do produto. */}
      <linearGradient id={`${id}-sombreado`} {...HORIZONTAL}>
        {PARADAS_SOMBREADO}
      </linearGradient>
    </defs>
  )
}

/** Reflexo vertical, mais forte no meio e sumindo nas pontas. */
function Reflexo({ x, y, w, h, t, opacity }: { x: number; y: number; w: number; h: number; t: Tintas; opacity?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={w / 2} fill={t.brilho} opacity={opacity} />
}

/** Linha clara (luz batendo na quina). */
const FIO = { fill: 'none', stroke: BRANCO, strokeLinecap: 'round' } as const

/* ---------- Caneca e modelos ---------- */

/** Corpo da caneca comum (viewBox 160), reaproveitado pelos modelos. */
const CORPO_CANECA = 'M42 54v69c0 4.4 14.3 7 32 7s32-2.6 32-7V54z'

/** `reflexo` atenua o brilho (acabamento fosco da caneca mágica). */
function CorpoCaneca({ t, reflexo = 1 }: { t: Tintas; reflexo?: number }) {
  return (
    <>
      <path d={CORPO_CANECA} fill={t.corpo} {...CONTORNO} />
      {/* Pé sem esmalte */}
      <path d="M42.4 120c0 4.4 14.2 7 31.6 7s31.6-2.6 31.6-7v3c0 4.4-14.2 7-31.6 7s-31.6-2.6-31.6-7z" fill={PRETO} opacity="0.1" />
      <ellipse cx="74" cy="54" rx="32" ry="6" fill={t.borda} {...CONTORNO} />
      <ellipse cx="74" cy="54.5" rx="29.2" ry="4.5" fill={t.interior} />
      <path d="M45.5 56.6c6.5 2.6 16.4 3.9 28.5 3.9s22-1.3 28.5-3.9" strokeWidth="0.9" strokeOpacity={0.45 * reflexo} {...FIO} />
      <Reflexo x={47.5} y={62} w={4.5} h={60} t={t} opacity={reflexo} />
      <Reflexo x={55} y={66} w={1.6} h={50} t={t} opacity={0.6 * reflexo} />
      <Reflexo x={100} y={64} w={1.4} h={52} t={t} opacity={0.35 * reflexo} />
    </>
  )
}

/** Grão no catálogo (viewBox 160): cada pontinho com ~1% da largura do corpo, como na foto. */
const FREQUENCIA_GLITTER = 1.15

/**
 * Glitter fino, medido na foto da caneca prata: sobre um cinza médio, um grão denso de pontinhos
 * CLAROS (é o brilho do glitter), alguns mais fortes, e um grão escuro bem discreto entre eles.
 * Gerado por ruído, então não pesa como milhares de círculos. `frequencia` é em unidades do
 * desenho (maior = grão mais fino). Com `comOriginal`, o grão vai por cima do próprio elemento;
 * sem, o filtro devolve só o grão (para pôr sobre algo já desenhado).
 */
export function FiltroGlitter({ id, frequencia, comOriginal = false }: { id: string; frequencia: number; comOriginal?: boolean }) {
  return (
    // Região folgada: a caixa de um traço não inclui a espessura dele, e o grão não pode cortar a alça.
    <filter id={id} x="-0.5" y="-0.5" width="2" height="2" colorInterpolationFilters="sRGB">
      {/* Grão escuro: sutil, só para o cinza não ficar liso */}
      <feTurbulence type="turbulence" baseFrequency={frequencia} numOctaves={1} seed={4} result="ruidoEscuro" />
      <feColorMatrix in="ruidoEscuro" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.5 0 0 0 -0.06" result="escuro" />
      {/* Pontinhos claros: densos, de intensidade variada */}
      <feTurbulence type="turbulence" baseFrequency={frequencia * 1.1} numOctaves={1} seed={19} result="ruidoClaro" />
      <feColorMatrix in="ruidoClaro" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.9 0 0 0 -0.42" result="claro" />
      {/* Faíscas: poucos pontos bem brancos, onde a luz bate em cheio numa partícula */}
      <feTurbulence type="turbulence" baseFrequency={frequencia * 1.3} numOctaves={1} seed={53} result="ruidoFaisca" />
      <feColorMatrix in="ruidoFaisca" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  6 0 0 0 -3.1" result="faisca" />
      <feMerge result="grao">
        <feMergeNode in="escuro" />
        <feMergeNode in="claro" />
        <feMergeNode in="faisca" />
      </feMerge>
      <feComposite in="grao" in2="SourceAlpha" operator="in" result="graoNoFormato" />
      {comOriginal && (
        <feMerge>
          <feMergeNode in="SourceGraphic" />
          <feMergeNode in="graoNoFormato" />
        </feMerge>
      )}
    </filter>
  )
}

/** Mapa (u, v) → ponto da alça: u = 0 onde nasce (dentro do corpo) e 1 no ponto mais afastado; v = 0 na junção de cima e 1 na de baixo. */
type PontoAlca = (u: number, v: number) => string

type Par = [number, number]

/**
 * Primeira curva da alça de coração: o braço de cima sai reto do corpo e faz o lobo pequeno,
 * descendo até a reentrância (chega na vertical, formando o "V").
 */
const LOBO_PEQUENO: [Par, Par, Par, Par] = [
  [0, 0],
  [0.2, 0],
  [0.37, 0.12],
  [0.37, 0.38],
]

/**
 * Alça de coração, medida na foto: coração inclinado com a PONTA na junção de baixo, encostada no
 * corpo. O braço de cima é o lobo pequeno, que desce até a reentrância (u 0,37, v 0,38); dela sobe
 * o lobo grande (topo em v 0,29), que contorna o lado de fora (u 0,96) e volta numa curva longa
 * até o braço de baixo, reto, na horizontal. `borda` é onde o traço nasce (um pouco dentro do
 * corpo) e `alcance` a distância até o ponto mais afastado. Só x passa pelo mapa (giro da prévia 3D).
 */
export function caminhoCoracao(x: (v: number) => number | string, borda: number, yTopo: number, yBase: number, alcance: number): string {
  const P: PontoAlca = (u, v) => `${x(borda + u * alcance)} ${Number((yTopo + v * (yBase - yTopo)).toFixed(2))}`
  const [p0, p1, p2, p3] = LOBO_PEQUENO
  return (
    `M${P(...p0)}C${P(...p1)} ${P(...p2)} ${P(...p3)}` +
    `C${P(0.42, 0.3)} ${P(0.55, 0.27)} ${P(0.68, 0.28)}` +
    `C${P(0.85, 0.29)} ${P(0.97, 0.42)} ${P(0.96, 0.57)}` +
    `C${P(0.95, 0.8)} ${P(0.75, 0.97)} ${P(0.5, 1)}` +
    `L${P(0, 1)}`
  )
}

const entre = (a: Par, b: Par, t: number): Par => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/**
 * Os dois pescoços brancos da alça de coração, sobre o próprio traço: o começo do lobo pequeno
 * (cortado em `t` por de Casteljau) e o mesmo comprimento do braço de baixo, que é reto.
 */
export function pescocosCoracao(
  x: (v: number) => number | string,
  borda: number,
  yTopo: number,
  yBase: number,
  alcance: number,
  t: number,
): string {
  const P = ([u, v]: Par) => `${x(borda + u * alcance)} ${Number((yTopo + v * (yBase - yTopo)).toFixed(2))}`
  const [p0, p1, p2, p3] = LOBO_PEQUENO
  const a = entre(p0, p1, t)
  const m = entre(p1, p2, t)
  const b = entre(a, m, t)
  const fim = entre(b, entre(m, entre(p2, p3, t), t), t)
  return `M${P(p0)}C${P(a)} ${P(b)} ${P(fim)}M${P([0, 1])}L${P([fim[0], 1])}`
}

/** Caneca casal: o par fica atrás, menor e virado para o outro lado (alça à esquerda). */
const PAR_CASAL = { centro: 50, escala: 0.82, deslocY: 19 }

function desenhar(tipo: TipoArte, p: Paleta, t: Tintas, area: Area | null): ReactNode {
  switch (tipo) {
    case 'azulejo': {
      // A peça é a própria área de impressão, com uma borda fina de cerâmica em volta.
      const a = area ?? { x: 20, y: 20, w: 120, h: 120 }
      return (
        <>
          <rect x={a.x + 1.5} y={a.y + 3} width={a.w + 2} height={a.h + 2} rx="2.5" fill={PRETO} opacity="0.12" />
          <rect x={a.x - 2} y={a.y - 2} width={a.w + 4} height={a.h + 4} rx="2.5" fill={p.base} {...CONTORNO} />
          <path d={`M${a.x} ${a.y - 0.8}h${a.w}`} strokeWidth="0.9" strokeOpacity="0.7" {...FIO} />
        </>
      )
    }
    case 'caneca':
    case 'caneca-interior-cor':
    case 'caneca-coracao':
      return <CorpoCaneca t={t} />
    case 'caneca-glitter':
      return (
        <>
          {/* Glitter é fosco: quase sem reflexo, só o sombreado do cilindro */}
          <CorpoCaneca t={t} reflexo={0.25} />
          {/* Grão no corpo e na borda; o interior, esmaltado de branco, é redesenhado por cima */}
          <g fill={BRANCO} filter={t.glitter}>
            <path d={CORPO_CANECA} />
            <ellipse cx="74" cy="54" rx="32" ry="6" />
          </g>
          <ellipse cx="74" cy="54.5" rx="29.2" ry="4.5" fill={t.interior} />
        </>
      )
    case 'caneca-magica':
      return (
        <>
          {/* Vapor: a arte aparece com a bebida quente */}
          <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2">
            <path d="M62 46c-3.6-4 3.6-7.6 0-12.6s3-8.4 0-12.4" strokeOpacity="0.16" />
            <path d="M74 44c-3.6-4.4 3.6-8.4 0-13.8s3-9.2 0-13.6" strokeOpacity="0.22" />
            <path d="M86 46c-3.6-4 3.6-7.6 0-12.6s3-8.4 0-12.4" strokeOpacity="0.16" />
          </g>
          {/* Acabamento fosco: reflexos mais discretos */}
          <CorpoCaneca t={t} reflexo={0.45} />
        </>
      )
    case 'caneca-casal': {
      const { centro, escala: e, deslocY } = PAR_CASAL
      const mesmo: MapaX = (v) => v
      return (
        <>
          <ellipse cx={centro} cy={127} rx={34} ry={4.2} fill={t.chao} />
          {/* O par: atrás, menor e espelhado (alça à esquerda) */}
          <g transform={`translate(${centro + 74 * e} ${deslocY}) scale(${-e} ${e})`}>
            <Tubo d={cabo(mesmo, 104, 68, 7, 13, 10, 7)} largura={8} cor={p.sombra} luz={p.claro} />
            <CorpoCaneca t={t} />
          </g>
          <CorpoCaneca t={t} />
        </>
      )
    }
    case 'caneca-chope':
      return (
        <>
          {/* Caneca térmica de parede dupla (opaca): corpo, aro de inox na boca e base de inox */}
          <path d="M46 30h56l-1.6 94a8 8 0 0 1-8 8H55.6a8 8 0 0 1-8-8z" fill={t.corpo} {...CONTORNO} />
          <path d="M47.8 120h52.4l-.1 4a8 8 0 0 1-8 8H55.9a8 8 0 0 1-8-8z" fill={t.metal} />
          <path d="M47.9 120h52.2" stroke={PRETO} strokeOpacity="0.15" strokeWidth="0.8" />
          <rect x="46" y="30" width="56" height="6" fill={t.metal} />
          <path d="M46.2 36h55.6" stroke={PRETO} strokeOpacity="0.15" strokeWidth="0.8" />
          <ellipse cx="74" cy="30" rx="28" ry="4.5" fill={t.metal} {...CONTORNO} />
          <ellipse cx="74" cy="30.4" rx="25" ry="3.2" fill={misturar(ACO_ESCURO, PRETO, 0.35)} />
          <Reflexo x={52} y={40} w={4} h={76} t={t} />
          <Reflexo x={59} y={44} w={1.5} h={64} t={t} opacity={0.6} />
          <Reflexo x={93.5} y={42} w={1.6} h={72} t={t} opacity={0.4} />
        </>
      )
    case 'xicara':
      return (
        <>
          {/* Pires */}
          <ellipse cx="78" cy="129" rx="46" ry="8.5" fill={p.sombra} {...CONTORNO} />
          <ellipse cx="78" cy="127.5" rx="46" ry="8.5" fill={t.corpo} {...CONTORNO} />
          <ellipse cx="78" cy="127" rx="31" ry="5" fill={p.sombra} opacity="0.3" />
          <path d="M34 128.5c5 4.4 23 7.2 44 7.2" strokeWidth="1" strokeOpacity="0.5" {...FIO} />
          <ellipse cx="78" cy="123" rx="17" ry="3.4" fill={PRETO} opacity="0.16" />
          {/* Xícara */}
          <path d="M52 84h52v8c0 18-11.5 31-26 31S52 110 52 92z" fill={t.corpo} {...CONTORNO} />
          <ellipse cx="78" cy="84" rx="26" ry="4.8" fill={t.borda} {...CONTORNO} />
          <ellipse cx="78" cy="84.4" rx="23.5" ry="3.5" fill={t.interior} />
          <path d="M56.5 90v5c0 8 2.6 14.6 6.4 18.6" strokeWidth="2.6" strokeOpacity="0.45" {...FIO} />
          <path d="M100 91v3c0 6-1.4 11-3.6 15" strokeWidth="1" strokeOpacity="0.3" {...FIO} />
        </>
      )
    case 'xicara-cha':
      return (
        <>
          <ellipse cx="78" cy="127.5" rx="54" ry="9.5" fill={p.sombra} {...CONTORNO} />
          <ellipse cx="78" cy="126" rx="54" ry="9.5" fill={t.corpo} {...CONTORNO} />
          <ellipse cx="78" cy="125" rx="36" ry="6" fill={p.sombra} opacity="0.28" />
          <path d="M26 127c6 5 27 8.2 52 8.2" strokeWidth="1" strokeOpacity="0.5" {...FIO} />
          <ellipse cx="78" cy="118.5" rx="20" ry="3.6" fill={PRETO} opacity="0.15" />
          <path d="M40 76h76l-1 10c-2.5 20-17 32-37 32S43.5 106 41 86z" fill={t.corpo} {...CONTORNO} />
          <ellipse cx="78" cy="76" rx="38" ry="6.2" fill={t.borda} {...CONTORNO} />
          <ellipse cx="78" cy="76.5" rx="35" ry="4.7" fill={t.interior} />
          <path d="M45.5 84c.6 9 3.6 16.6 8.6 22" strokeWidth="2.6" strokeOpacity="0.45" {...FIO} />
          <path d="M112 85c-1 7-3.4 12.6-7 17" strokeWidth="1" strokeOpacity="0.3" {...FIO} />
        </>
      )
    case 'copo-long':
      return (
        <>
          <path d="M54 26h52l-5 102a5 5 0 0 1-5 4.6H64a5 5 0 0 1-5-4.6z" fill={t.corpo} fillOpacity={p.opacidade} {...CONTORNO} />
          <path d="M58.4 114h43.2l-.6 14a5 5 0 0 1-5 4.6H64a5 5 0 0 1-5-4.6z" fill={p.sombra} opacity="0.4" />
          <ellipse cx="80" cy="114.4" rx="21.4" ry="3" fill={BRANCO} fillOpacity="0.28" stroke={BRANCO} strokeOpacity="0.4" strokeWidth="0.8" />
          <path d="M57.5 30l4.4 82M102.5 30l-4.4 82" strokeWidth="0.9" strokeOpacity="0.45" {...FIO} />
          <ellipse cx="80" cy="26" rx="26" ry="4.5" fill={BRANCO} fillOpacity="0.55" {...CONTORNO} />
          <ellipse cx="80" cy="26.4" rx="23.4" ry="3.2" fill={p.sombra} fillOpacity="0.35" />
          <Reflexo x={59} y={32} w={3.6} h={80} t={t} />
          <Reflexo x={65} y={36} w={1.4} h={66} t={t} opacity={0.55} />
          <Reflexo x={97} y={34} w={1.5} h={74} t={t} opacity={0.5} />
        </>
      )
    case 'copo-termico':
      return (
        <>
          <path d="M49 46h62l-7 80a6 6 0 0 1-6 5.5H62a6 6 0 0 1-6-5.5z" fill={t.corpo} {...CONTORNO} />
          <path d="M56.5 124h47l-.1 2a6 6 0 0 1-6 5.5H62.6a6 6 0 0 1-6-5.5z" fill={PRETO} opacity="0.14" />
          <rect x="49.4" y="46" width="61.2" height="5" fill={t.metal} />
          <path d="M49.6 51h60.8" stroke={PRETO} strokeOpacity="0.15" strokeWidth="0.8" />
          {/* Tampa com saída de bebida */}
          <path d="M51 34h58a3 3 0 0 1 3 3v9H48v-9a3 3 0 0 1 3-3z" fill={t.tampa} {...CONTORNO} />
          <path d="M49 40h62" stroke={PRETO} strokeOpacity="0.25" strokeWidth="0.8" />
          <path d="M51 35.6h58" strokeWidth="0.8" strokeOpacity="0.3" {...FIO} />
          <rect x="62" y="36.4" width="16" height="2.4" rx="1.2" fill={PRETO} opacity="0.55" />
          <Reflexo x={55} y={56} w={4.2} h={66} t={t} />
          <Reflexo x={62} y={58} w={1.4} h={56} t={t} opacity={0.55} />
          <Reflexo x={103.5} y={56} w={1.4} h={58} t={t} opacity={0.35} />
        </>
      )
    case 'copo-twister':
      return (
        <>
          <path d="M50 61a30 22 0 0 1 60 0z" fill={BRANCO} fillOpacity="0.55" {...CONTORNO} />
          <path d="M57 56c2-8 8-13.5 16-15.5" strokeWidth="2.2" strokeOpacity="0.75" {...FIO} />
          <path d="M52 64h56l-6 62a6 6 0 0 1-6 5.5H64a6 6 0 0 1-6-5.5z" fill={t.corpo} fillOpacity={p.opacidade} {...CONTORNO} />
          {/* Gomos torcidos do pé */}
          <g fill="none" strokeLinecap="round" strokeWidth="1.3">
            {[62, 70, 78, 86, 94].map((x) => (
              <g key={x}>
                <path d={`M${x} 116c2.6 4 3.4 8.6 2.6 14`} stroke={BRANCO} strokeOpacity="0.45" />
                <path d={`M${x + 2.4} 116c2.6 4 3.4 8.6 2.6 14`} stroke={PRETO} strokeOpacity="0.1" />
              </g>
            ))}
          </g>
          <rect x="48" y="58" width="64" height="7" rx="3.5" fill={t.tampa} {...CONTORNO} />
          <path d="M51 60h58" strokeWidth="0.9" strokeOpacity="0.45" {...FIO} />
          <Reflexo x={57} y={70} w={3.6} h={44} t={t} />
          <Reflexo x={98.5} y={70} w={1.4} h={42} t={t} opacity={0.5} />
        </>
      )
    case 'taca':
      return (
        <>
          <ellipse cx="80" cy="128" rx="24" ry="5" fill={t.corpo} fillOpacity={p.opacidade} {...CONTORNO} />
          <path d="M59 128.4c5 2.6 12 3.4 21 3.4" strokeWidth="1" strokeOpacity="0.55" {...FIO} />
          <ellipse cx="80" cy="125.6" rx="7" ry="2" fill={p.sombra} opacity="0.4" />
          <path d="M77.6 86h4.8l.6 39h-6z" fill={t.corpo} fillOpacity={p.opacidade} />
          <path d="M78.6 92v30" strokeWidth="1" strokeOpacity="0.6" {...FIO} />
          <ellipse cx="80" cy="88" rx="5" ry="2.4" fill={p.sombra} fillOpacity={p.opacidade} />
          <path d="M42 28h76c0 36-16 60-38 60S42 64 42 28z" fill={t.corpo} fillOpacity={p.opacidade} {...CONTORNO} />
          <path d="M45.5 31c0 34 15 54 34.5 54" strokeWidth="0.8" strokeOpacity="0.4" {...FIO} />
          <ellipse cx="80" cy="28" rx="38" ry="5" fill={BRANCO} fillOpacity="0.5" {...CONTORNO} />
          <ellipse cx="80" cy="28.4" rx="35.4" ry="3.6" fill={p.sombra} fillOpacity="0.3" />
          <path d="M50 37c0 18 5 31 13 40" strokeWidth="3.5" strokeOpacity="0.55" {...FIO} />
          <path d="M57 36c.4 12 2.6 21 6 28" strokeWidth="1.2" strokeOpacity="0.4" {...FIO} />
          <path d="M110 38c-1 12-4.4 22-10 30" strokeWidth="1.4" strokeOpacity="0.35" {...FIO} />
        </>
      )
    case 'squeeze':
      return (
        <>
          <rect x="73" y="7" width="14" height="20" rx="7" fill="none" stroke={ACO_ESCURO} strokeWidth="3" />
          <path d="M74.6 12c.6-2.4 2.4-3.6 5.4-3.6" strokeWidth="1" strokeOpacity="0.7" {...FIO} />
          <rect x="68" y="22" width="24" height="14" rx="4" fill={t.grafite} />
          <path d="M72 25v8M76 25v8M80 25v8M84 25v8M88 25v8" stroke={PRETO} strokeOpacity="0.35" strokeWidth="1" />
          <path d="M70 36h20l6 10H64z" fill={t.tampa} />
          <path d="M56 60c0-8.8 7.2-14 16-14h16c8.8 0 16 5.2 16 14v62a10 10 0 0 1-10 10H66a10 10 0 0 1-10-10z" fill={t.corpo} {...CONTORNO} />
          <path d="M56.4 58.6h47.2M56.2 124h47.6" stroke={PRETO} strokeOpacity="0.12" strokeWidth="1" />
          <path d="M62 50c3-2.2 6-3 10-3" strokeWidth="1.4" strokeOpacity="0.5" {...FIO} />
          <Reflexo x={60} y={58} w={4} h={66} t={t} />
          <Reflexo x={66.5} y={62} w={1.4} h={56} t={t} opacity={0.55} />
          <Reflexo x={98.6} y={60} w={1.4} h={60} t={t} opacity={0.35} />
        </>
      )
    case 'garrafa':
      return (
        <>
          <rect x="63" y="14" width="34" height="22" rx="6" fill={t.tampa} {...CONTORNO} />
          <path d="M67.5 18v14M72 18v14M76.5 18v14M81 18v14M85.5 18v14M90 18v14" stroke={PRETO} strokeOpacity="0.22" strokeWidth="0.9" />
          <path d="M66 16.4h28" strokeWidth="0.9" strokeOpacity="0.35" {...FIO} />
          <rect x="65" y="36" width="30" height="6" fill={t.metal} />
          <path d="M58 54c0-6.6 5.4-12 12-12h20c6.6 0 12 5.4 12 12v72a8 8 0 0 1-8 8H66a8 8 0 0 1-8-8z" fill={t.corpo} {...CONTORNO} />
          <path d="M58.3 126h43.4v.4a8 8 0 0 1-8 7.6H66a8 8 0 0 1-7.7-7.6z" fill={PRETO} opacity="0.12" />
          <path d="M62 49c1.6-3 4.4-5 8-5.4" strokeWidth="1.4" strokeOpacity="0.5" {...FIO} />
          <Reflexo x={61.5} y={52} w={3.8} h={72} t={t} />
          <Reflexo x={68} y={56} w={1.3} h={60} t={t} opacity={0.55} />
          <Reflexo x={96.6} y={54} w={1.3} h={66} t={t} opacity={0.35} />
        </>
      )
    case 'caixa':
      return (
        <>
          <rect x="36" y="64" width="88" height="66" rx="3" fill={t.corpo} {...CONTORNO} />
          <rect x="36.6" y="68" width="86.8" height="5" fill={PRETO} opacity="0.12" />
          <rect x="74" y="64" width="12" height="66" fill={t.laco} />
          <rect x="32" y="50" width="96" height="18" rx="3" fill={t.borda} {...CONTORNO} />
          <path d="M35 52.2h90" strokeWidth="1" strokeOpacity="0.5" {...FIO} />
          <rect x="74" y="50" width="12" height="18" fill={t.laco} />
          <path d="M74.6 50v80M85.4 50v80" stroke={PRETO} strokeOpacity="0.12" strokeWidth="0.8" />
          {/* Laço */}
          <path d="M80 47c-8-11-21-14-24-8-2.4 5 9 10 24 8z" fill={t.laco} />
          <path d="M80 47c8-11 21-14 24-8 2.4 5-9 10-24 8z" fill={t.laco} />
          <path d="M79 46.6c-6-5-13-7-18.6-6.4M81 46.6c6-5 13-7 18.6-6.4" fill="none" stroke={PRETO} strokeOpacity="0.2" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M60 40c3-1.6 6.6-1.2 10 .6" strokeWidth="1.1" strokeOpacity="0.55" {...FIO} />
          <rect x="75.5" y="42.5" width="9" height="8" rx="3" fill={misturar(ROSA_LOGO, PRETO, 0.18)} />
          <path d="M77.5 44.4h3" strokeWidth="1" strokeOpacity="0.5" {...FIO} />
        </>
      )
    case 'carregador':
      return (
        <>
          {/* Cabo enrolado no chão, saindo por baixo do carregador */}
          <path
            d="M80 104c0 12 4 20 20 21s27-5 27-14-9-13-17-9"
            fill="none"
            stroke={p.sombra}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path d="M80 104c0 12 4 20 20 21s27-5 27-14-9-13-17-9" strokeWidth="1.2" strokeOpacity="0.4" {...FIO} />
          <rect x="102" y="96.5" width="11" height="8" rx="2.4" fill={t.borda} transform="rotate(-24 107.5 100.5)" {...CONTORNO} />
          <rect x="96.6" y="97.6" width="6" height="5" rx="1.2" fill={t.metal} transform="rotate(-24 107.5 100.5)" />
          {/* Pinos da tomada (padrão brasileiro) */}
          <rect x="68" y="22" width="6" height="22" rx="3" fill={t.metal} />
          <rect x="86" y="22" width="6" height="22" rx="3" fill={t.metal} />
          {/* Corpo */}
          <rect x="52" y="40" width="56" height="60" rx="12" fill={t.corpo} {...CONTORNO} />
          <path d="M55 46c0-2.8 2.4-4.6 6-4.6h38" strokeWidth="1.2" strokeOpacity="0.55" {...FIO} />
          <rect x="52.6" y="88" width="54.8" height="11.4" rx="0" fill={PRETO} opacity="0.06" />
          {/* Porta USB-C e LED */}
          <rect x="70" y="75" width="20" height="7.5" rx="3.75" fill={t.grafite} />
          <rect x="73" y="77.6" width="14" height="2.4" rx="1.2" fill={PRETO} opacity="0.55" />
          <circle cx="80" cy="55" r="1.7" fill={misturar(ROSA_LOGO, BRANCO, 0.15)} />
          {/* Plugue do cabo entrando por baixo */}
          <rect x="74" y="99" width="12" height="8" rx="2.4" fill={t.borda} {...CONTORNO} />
          <Reflexo x={57} y={50} w={4} h={40} t={t} />
          <Reflexo x={63.5} y={54} w={1.4} h={30} t={t} opacity={0.5} />
        </>
      )
    case 'carregador-inducao':
      return (
        <>
          {/* Cabo saindo por trás da base */}
          <path d="M112 106c10-2 18-10 18-24 0-10 4-16 10-18" fill="none" stroke={GRAFITE} strokeWidth="3.4" strokeLinecap="round" />
          {/* Lateral e tampo da base */}
          <path d="M40 106v8c0 6.6 17.9 12 40 12s40-5.4 40-12v-8z" fill={t.corpo} {...CONTORNO} />
          <path d="M40.4 113c2 5.8 19 10.4 39.6 10.4s37.6-4.6 39.6-10.4" stroke={PRETO} strokeOpacity="0.1" strokeWidth="1" fill="none" />
          <ellipse cx="80" cy="106" rx="40" ry="12" fill={t.borda} {...CONTORNO} />
          <ellipse cx="80" cy="106" rx="31" ry="8.6" fill={PRETO} opacity="0.06" />
          <ellipse cx="80" cy="106" rx="24" ry="6.6" fill="none" stroke={BRANCO} strokeOpacity="0.5" strokeWidth="1" />
          <path d="M44 103.4c6-4.6 19.6-7.4 36-7.4" strokeWidth="1.2" strokeOpacity="0.6" {...FIO} />
          {/* Raio (indicador de carga) */}
          <path d="M81.6 101.4l-4.4 5.2h3.4l-1.4 4 4.6-5.4h-3.4z" fill={ROSA_LOGO} />
          {/* Ondas de energia */}
          <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6">
            <path d="M64 86c9-5.4 23-5.4 32 0" strokeOpacity="0.26" />
            <path d="M56 74c14-8.6 34-8.6 48 0" strokeOpacity="0.18" />
            <path d="M48 62c19-11.6 45-11.6 64 0" strokeOpacity="0.1" />
          </g>
        </>
      )
    case 'capinha': {
      const vidro = p.opacidade < 1
      return (
        <>
          {/* Celular por baixo: só aparece através da capinha transparente */}
          {vidro && <rect x="52" y="20" width="56" height="110" rx="12.5" fill={misturar(GRAFITE, BRANCO, 0.25)} />}
          <rect x="49" y="17" width="62" height="116" rx="15" fill={t.corpo} fillOpacity={vidro ? 0.45 : 1} {...CONTORNO} />
          <rect x="49" y="17" width="62" height="116" rx="15" fill="none" stroke={BRANCO} strokeOpacity={vidro ? 0.7 : 0.25} strokeWidth="1.6" />
          {/* Botões laterais */}
          <rect x="110" y="44" width="2.6" height="18" rx="1.3" fill={p.sombra} />
          <rect x="47.4" y="38" width="2.6" height="8" rx="1.3" fill={p.sombra} />
          <rect x="47.4" y="52" width="2.6" height="13" rx="1.3" fill={p.sombra} />
          <rect x="47.4" y="68" width="2.6" height="13" rx="1.3" fill={p.sombra} />
          {/* Recorte da câmera com borda elevada */}
          <rect x="55" y="23" width="29" height="29" rx="9" fill={p.sombra} />
          <rect x="56.4" y="24.4" width="26.2" height="26.2" rx="7.8" fill={GRAFITE} />
          {[
            [63.4, 31.4],
            [63.4, 43.6],
            [75.4, 37.5],
          ].map(([cx, cy]) => (
            <g key={`${cx}-${cy}`}>
              <circle cx={cx} cy={cy} r="5" fill="#1C1C1C" stroke="#5A5A5A" strokeWidth="1.2" />
              <circle cx={cx} cy={cy} r="2.2" fill="#2E3440" />
              <circle cx={cx - 1.4} cy={cy - 1.4} r="0.9" fill={BRANCO} opacity="0.6" />
            </g>
          ))}
          <circle cx="76" cy="28.6" r="1.6" fill="#F3EED4" />
          {/* Pingo da marca em alto-relevo */}
          <circle cx="80" cy="88" r="5.4" fill={PRETO} opacity="0.08" />
          <circle cx="79.4" cy="87.4" r="5.4" fill="none" stroke={BRANCO} strokeOpacity="0.35" strokeWidth="1" />
          <Reflexo x={54} y={58} w={4} h={66} t={t} />
          <Reflexo x={60.5} y={62} w={1.4} h={54} t={t} opacity={0.5} />
          <Reflexo x={104.5} y={60} w={1.4} h={60} t={t} opacity={0.35} />
        </>
      )
    }
  }
}

/* ---------- Parte assimétrica (cabo, canudo, aba da tampa) ---------- */

type MapaX = (x: number) => number

/** Quarto de círculo em cubic (constante de Bézier), para o cabo poder encolher só em x. */
const K = 0.5523

/** Partes que, no catálogo, ficam por cima do corpo (as demais ficam atrás). */
const PARTE_POR_CIMA = new Set<TipoArte>(['copo-termico'])

/** Centro horizontal do corpo (a escala em x da parte assimétrica é em torno dele). */
function centroCorpo(tipo: TipoArte): number {
  const area = AREAS[tipo]
  return area ? area.x + area.w / 2 : 80
}

/** Cabo em "C": reta de entrada, meia-volta (r) à direita, trecho reto (reto) e reta de saída. Só x é mapeado. */
function cabo(x: MapaX, xIn: number, y0: number, entrada: number, r: number, reto: number, saida: number) {
  const xc = xIn + entrada
  const xr = xc + r
  const y1 = y0 + 2 * r + reto
  const k = r * K
  const meio = reto > 0 ? `L${x(xr)} ${y0 + r + reto}` : ''
  return (
    `M${x(xIn)} ${y0}L${x(xc)} ${y0}C${x(xc + k)} ${y0} ${x(xr)} ${y0 + r - k} ${x(xr)} ${y0 + r}` +
    meio +
    `C${x(xr)} ${y0 + r + reto + k} ${x(xc + k)} ${y1} ${x(xc)} ${y1}L${x(xc - saida)} ${y1}`
  )
}

/** Traço principal + filete de luz levemente acima (dá volume ao cabo/canudo). */
function Tubo({
  d,
  cor,
  largura,
  luz,
  juncao,
  ponta = 'round',
}: {
  d: string
  cor: string
  largura: number
  luz: string
  juncao?: 'round'
  /** `butt` corta reto (ex.: o pescoço branco termina rente onde começa a cor). */
  ponta?: 'round' | 'butt'
}) {
  return (
    <>
      <path d={d} fill="none" stroke={cor} strokeWidth={largura} strokeLinecap={ponta} strokeLinejoin={juncao} />
      <path d={d} fill="none" stroke={PRETO} strokeOpacity="0.12" strokeWidth={largura * 0.35} strokeLinecap={ponta} strokeLinejoin={juncao} transform="translate(0.5 1)" />
      <path d={d} fill="none" stroke={luz} strokeOpacity="0.6" strokeWidth={largura * 0.28} strokeLinecap={ponta} strokeLinejoin={juncao} transform="translate(-0.4 -0.9)" />
    </>
  )
}

/** Branco da porcelana na lateral do corpo (onde a alça encosta), um pouco na sombra. */
const BRANCO_LATERAL = misturar(BRANCO, PRETO, 0.1)

/**
 * Alça colorida que sai do corpo com um pescoço branco curto (é assim que a porcelana vem: só a
 * alça é mergulhada na cor). `pescocos` são os trechos da própria alça, de dentro do corpo até
 * x = 110, desenhados em branco por cima; de lado (prévia girando) encurtam junto com a alça.
 */
function AlcaColorida({
  d,
  pescocos,
  largura,
  cor,
  juncao,
}: {
  d: string
  pescocos: string
  largura: number
  cor: string
  juncao?: 'round'
}) {
  return (
    <>
      <Tubo d={d} largura={largura} cor={misturar(cor, PRETO, 0.08)} luz={misturar(cor, BRANCO, 0.4)} juncao={juncao} />
      <Tubo d={pescocos} largura={largura} cor={BRANCO_LATERAL} luz={BRANCO} ponta="butt" />
    </>
  )
}

/** Onde as alças nascem (um pouco dentro do corpo, cuja lateral fica em x = 106). */
const BORDA_ALCA = 104

/** Cabo da caneca comum (e da mágica e da casal). */
const caboCaneca = (x: MapaX) => cabo(x, BORDA_ALCA, 68, 7, 13, 10, 7)

/** Alça e interior de cor (foto): "D" de meia-volta, junções em y 65,5 e 103,5. */
const caboInteriorCor = (x: MapaX) => cabo(x, BORDA_ALCA, 65.5, 2, 19, 0, 2)
/** Até x = 110 o "D" quase não sai da altura da junção: o pescoço pode ser reto. */
const pescocosInteriorCor = (x: MapaX) => `M${x(BORDA_ALCA)} 65.5L${x(110)} 65.9M${x(BORDA_ALCA)} 103.5L${x(110)} 103.1`

/**
 * Glitter (foto): alça em "D" alto, junções a 14,5% e 66% da altura do corpo (y 65 e 104), lado de
 * fora a 39% da largura do corpo (x 131 na borda externa). O braço de cima sai quase reto e faz a
 * curva larga; o de baixo volta mais fechado, subindo um pouco até o corpo.
 */
const caboGlitter = (x: MapaX) =>
  `M${x(BORDA_ALCA)} 65C${x(119)} 63.6 ${x(127.6)} 70 ${x(127.6)} 82C${x(127.6)} 95 ${x(120)} 104.6 ${x(BORDA_ALCA)} 104`

/** Alça de coração (foto): junções a 18% e 71% da altura do corpo (y 67,7 e 107,7), alcance de 40. */
const CORACAO_CATALOGO = [BORDA_ALCA, 67.7, 107.7, 40] as const
const coracaoCaneca = (x: MapaX) => caminhoCoracao(x, ...CORACAO_CATALOGO)
/** Corte do lobo pequeno em que o pescoço branco termina (x ≈ 110, como nas outras alças). */
const T_PESCOCO_CORACAO = 0.27

function desenharParte(tipo: TipoArte, p: Paleta, x: MapaX, id: string): ReactNode {
  const tubo = { cor: p.sombra, luz: p.claro }
  switch (tipo) {
    case 'caneca':
    case 'caneca-magica':
    case 'caneca-casal':
      return <Tubo d={caboCaneca(x)} largura={8} {...tubo} />
    case 'caneca-glitter':
      return (
        <>
          <defs>
            <FiltroGlitter id={`${id}-glitter`} frequencia={FREQUENCIA_GLITTER} comOriginal />
          </defs>
          <g filter={`url(#${id}-glitter)`}>
            {/* Mesmo tom do corpo: o glitter espalha a luz e a alça quase não escurece */}
            <Tubo d={caboGlitter(x)} largura={6.5} cor={misturar(p.base, PRETO, 0.06)} luz={p.claro} />
          </g>
        </>
      )
    case 'caneca-interior-cor':
      return <AlcaColorida d={caboInteriorCor(x)} pescocos={pescocosInteriorCor(x)} largura={7.5} cor={p.detalhe} />
    case 'caneca-coracao':
      return (
        <AlcaColorida
          d={coracaoCaneca(x)}
          pescocos={pescocosCoracao(x, ...CORACAO_CATALOGO, T_PESCOCO_CORACAO)}
          largura={6}
          cor={p.detalhe}
          juncao="round"
        />
      )
    case 'caneca-chope':
      return <Tubo d={cabo(x, 101, 50, 9, 12, 34, 9)} largura={8} {...tubo} />
    case 'xicara':
      return <Tubo d={cabo(x, 102, 90, 4, 8, 0, 6)} largura={5.5} {...tubo} />
    case 'xicara-cha':
      return <Tubo d={cabo(x, 114, 84, 3, 10, 0, 7)} largura={6} {...tubo} />
    case 'copo-twister':
      // O canudo continua por dentro do copo (aparece através do plástico translúcido).
      return <Tubo d={`M${x(103)} 16L${x(68)} 118`} largura={5} {...tubo} />
    case 'copo-termico':
      return <Tubo d={`M${x(92.5)} 33H${x(100.5)}`} largura={5} cor={p.tampa} luz={misturar(p.tampa, BRANCO, 0.4)} />
    default:
      return null
  }
}

interface ParteAssimetricaProps {
  tipo: TipoArte
  cor: CorProduto
  /** 1 = como no catálogo; 0 = de perfil; negativo = espelhado (do outro lado). */
  escalaX?: number
}

/** Só a parte assimétrica do produto, com as coordenadas x encolhidas em torno do centro do corpo. */
export function ParteAssimetrica({ tipo, cor, escalaX = 1 }: ParteAssimetricaProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  if (!TIPOS_ASSIMETRICOS.has(tipo)) return null
  const centro = centroCorpo(tipo)
  const x: MapaX = (v) => Number((centro + escalaX * (v - centro)).toFixed(3))
  return <g>{desenharParte(tipo, criarPaleta(tipo, cor), x, id)}</g>
}

/** Garante que a tinta da prévia apareça sobre a cor do produto (ex.: rosa sobre caneca rosa vira branco). */
function tintaLegivel(tinta: string, fundo: string): string {
  if (contraste(tinta, fundo) >= 2) return tinta
  return contraste(BRANCO, fundo) >= contraste(GRAFITE, fundo) ? BRANCO : GRAFITE
}

function quebrarLinhas(texto: string): string[] {
  const limpo = texto.trim().replace(/\s+/g, ' ')
  if (limpo.length <= 9 || !limpo.includes(' ')) return [limpo]
  const meio = limpo.length / 2
  let melhor = -1
  for (let i = 0; i < limpo.length; i += 1) {
    if (limpo[i] === ' ' && (melhor === -1 || Math.abs(i - meio) < Math.abs(melhor - meio))) melhor = i
  }
  return [limpo.slice(0, melhor), limpo.slice(melhor + 1)]
}

interface EstampaProps {
  area: Area
  idRecorte: string
  texto: string
  fantasma: boolean
  tinta: string
  fundo: string
  mostrarArea: boolean
  imagem?: string
  ajustes?: AjustesEstampa
}

/** Texto e imagem aplicados na área de impressão (também usada no posicionador da personalização rápida). */
export function Estampa({
  area,
  idRecorte,
  texto,
  fantasma,
  tinta,
  fundo,
  mostrarArea,
  imagem,
  ajustes = AJUSTES_AUTOMATICOS,
}: EstampaProps) {
  const corTexto = tintaLegivel(tinta, fundo)
  const corArea = contraste(ROSA_LOGO, fundo) >= 2 ? 'var(--cor-marca)' : tintaLegivel(GRAFITE, fundo)
  const linhas = texto.trim() ? quebrarLinhas(texto) : []
  const juntos = Boolean(imagem) && linhas.length > 0

  // Caixa normalizada (0 a 1) para coordenadas do SVG.
  const naArea = (c: Caixa) => ({ x: area.x + c.x * area.w, y: area.y + c.y * area.h, w: c.w * area.w, h: c.h * area.h })
  const caixaImagem = naArea(caixaEstampa('imagem', juntos, ajustes.imagem))
  const caixaTexto = caixaEstampa('texto', juntos, ajustes.texto)
  const t = naArea(caixaTexto)

  const maiorLinha = Math.max(1, ...linhas.map((l) => l.length))
  const tamanho = Math.min(
    (t.w * 0.9) / (maiorLinha * 0.6),
    (t.h * 0.78) / (linhas.length * 1.1 || 1),
    17 * caixaTexto.escala,
  )
  const entrelinha = tamanho * 1.1
  const centroX = t.x + t.w / 2
  const primeiraLinha = t.y + t.h / 2 - ((linhas.length - 1) * entrelinha) / 2

  return (
    <g>
      <clipPath id={idRecorte}>
        <rect x={area.x} y={area.y} width={area.w} height={area.h} rx="3" />
      </clipPath>
      {mostrarArea && (
        <rect
          x={area.x}
          y={area.y}
          width={area.w}
          height={area.h}
          rx="3"
          fill="none"
          strokeWidth="1.2"
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
          style={{ stroke: corArea }}
        />
      )}
      {imagem && (
        <g key={imagem} className={styles.estampa} clipPath={`url(#${idRecorte})`}>
          <image
            href={imagem}
            x={caixaImagem.x}
            y={caixaImagem.y}
            width={caixaImagem.w}
            height={caixaImagem.h}
            preserveAspectRatio="xMidYMid meet"
          />
        </g>
      )}
      {linhas.length > 0 && (
        <g key={corTexto} className={styles.estampa} clipPath={`url(#${idRecorte})`}>
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={tamanho}
            fontWeight={700}
            fill={corTexto}
            opacity={fantasma ? 0.4 : 1}
            style={{ fontFamily: 'var(--fonte-titulo)' }}
          >
            {linhas.map((linha, i) => (
              <tspan key={i} x={centroX} y={primeiraLinha + i * entrelinha}>
                {linha}
              </tspan>
            ))}
          </text>
        </g>
      )}
    </g>
  )
}

interface ProdutoArteProps {
  tipo: TipoArte
  cor: CorProduto
  className?: string
  /** Texto de prévia aplicado na área de impressão (proposta Ateliê). */
  texto?: string
  /** Mostra o texto apagado, como exemplo, enquanto a pessoa não digita. */
  textoFantasma?: boolean
  tinta?: string
  /** URL (ex.: blob local) de uma imagem aplicada na área de impressão. */
  imagem?: string
  /** Posição e tamanho do texto e da imagem (automático quando ausente). */
  ajustes?: AjustesEstampa
  /** Contorno tracejado da área de impressão. */
  mostrarArea?: boolean
  /** Omite cabo/canudo/aba (a prévia 3D desenha essa parte à parte, girando junto). */
  semParteAssimetrica?: boolean
  /** Medida real: define o formato do azulejo. */
  impressao?: EspecImpressao
}

/*
 * Memorizada: o desenho só depende das props. Passe `cor`, `ajustes` e `impressao` como objetos
 * estáveis (do catálogo ou do estado) e nunca os altere no lugar: um objeto novo a cada
 * renderização anula a memorização, e um alterado no lugar não redesenha.
 */
export const ProdutoArte = memo(function ProdutoArte({
  tipo,
  cor,
  className,
  texto = '',
  textoFantasma = false,
  tinta = GRAFITE,
  imagem,
  ajustes,
  mostrarArea = false,
  semParteAssimetrica = false,
  impressao,
}: ProdutoArteProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const paleta = criarPaleta(tipo, cor)
  const tintas = criarTintas(id)
  const area = areaDe(tipo, impressao)
  const [sombraRx, sombraCy] = SOMBRA[tipo]
  const mostrarParte = !semParteAssimetrica
  const fundo = paleta.opacidade < 1 ? misturar(paleta.base, FUNDO_CARD, 1 - paleta.opacidade) : paleta.base

  return (
    <svg className={cx(styles.arte, className)} viewBox="0 0 160 160" aria-hidden="true" focusable="false">
      <Gradientes id={id} p={paleta} />
      <ellipse cx="80" cy={sombraCy + 0.5} rx={sombraRx * 1.15} ry="6" fill={tintas.chao} />
      {mostrarParte && !PARTE_POR_CIMA.has(tipo) && <ParteAssimetrica tipo={tipo} cor={cor} />}
      {desenhar(tipo, paleta, tintas, area)}
      {mostrarParte && PARTE_POR_CIMA.has(tipo) && <ParteAssimetrica tipo={tipo} cor={cor} />}
      {area && (mostrarArea || texto.trim() || imagem) && (
        <Estampa
          area={area}
          idRecorte={`area-${id}`}
          texto={texto}
          fantasma={textoFantasma}
          tinta={tinta}
          fundo={fundo}
          mostrarArea={mostrarArea}
          imagem={imagem}
          ajustes={ajustes}
        />
      )}
      {area && (texto.trim() || imagem) && (
        <rect x={area.x} y={area.y} width={area.w} height={area.h} fill={tintas.sombreado} pointerEvents="none" />
      )}
    </svg>
  )
})
