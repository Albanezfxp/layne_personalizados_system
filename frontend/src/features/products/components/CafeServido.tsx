import { useId, type CSSProperties } from 'react'
import type { TipoArte } from '../../../types/produto'
import { arteBase } from '../modelosCaneca'
import styles from './CafeServido.module.css'

/*
 * Abertura da prévia: um jato de café de cerca de 1 s cai dentro do produto, respinga e deixa o café
 * um pouco abaixo da borda. Toca uma vez, ao montar, só com CSS/SVG (sem biblioteca); quem prefere
 * menos movimento vê direto o produto com café, sem o jato.
 * A camada usa o mesmo viewBox do desenho da prévia, para o café cair dentro da boca.
 */

interface Elipse {
  cx: number
  cy: number
  rx: number
  ry: number
}

interface Cena {
  /** viewBox do desenho da prévia em que a camada se sobrepõe. */
  largura: number
  altura: number
  /** Boca do produto (elipse interna do desenho): recorta o café, a parede da frente esconde o resto. */
  boca: Elipse
  /** Quanto o café fica abaixo da borda no fim (a parede interna aparece atrás dele). */
  abaixoDaBorda: number
  /** Quanto abaixo do nível final o café começa a subir durante o jato. */
  subida: number
  /** Multiplica os detalhes (jato, gotas), desenhados na escala da xícara de 160 x 160. */
  escala: number
  /** Altura (y do desenho) em que o jato aparece; negativa = acima da prévia, no espaço livre da página. */
  topoJato: number
}

const CENAS: Partial<Record<TipoArte, Cena>> = {
  // Caneca da prévia 3D (viewBox 400 x 420; boca = elipse interna de CanecaCorpo, em Visualizador3D).
  caneca: {
    largura: 400,
    altura: 420,
    boca: { cx: 190, cy: 72, rx: 108, ry: 17 },
    abaixoDaBorda: 12,
    subida: 10,
    escala: 2.6,
    topoJato: -80,
  },
  // Silhuetas do catálogo (ProdutoArte, viewBox 160 x 160).
  xicara: {
    largura: 160,
    altura: 160,
    boca: { cx: 78, cy: 84.4, rx: 23.5, ry: 3.5 },
    abaixoDaBorda: 1.75,
    subida: 5,
    escala: 1,
    topoJato: 0,
  },
  'xicara-cha': {
    largura: 160,
    altura: 160,
    boca: { cx: 78, cy: 76.5, rx: 35, ry: 4.7 },
    abaixoDaBorda: 2.35,
    subida: 6,
    escala: 1,
    topoJato: 0,
  },
}

/* Cores fixas da ilustração (o café), não da interface. */
const CAFE_ESCURO = '#2B170C'
const CAFE_MEDIO = '#4A2C19'
const CAFE_CLARO = '#7A4B2C'
const CREMA = '#B07C4E'
const ESPUMA = '#C99566'
const BRANCO = '#FFFFFF'

/** Trecho fino acima do topo do jato: é o fim dele, que cai por último (na escala 1). */
const CAUDA = 30
/** Trecho do alto em que o jato surge aos poucos (na escala 1). */
const DESVANECER = 19

/** Segundos desde a abertura em que cada onda nasce no ponto de queda (a última é a gota final). */
const ONDAS = [0.38, 0.62, 0.86, 1.1, 1.4]

/** Respingos do primeiro contato: deslocamento final (x) e altura do salto (y), na escala 1. */
const RESPINGOS = [
  { dx: -3.2, dy: -4.2, atraso: 0.36 },
  { dx: 2.6, dy: -5, atraso: 0.39 },
  { dx: -1.2, dy: -6, atraso: 0.42 },
  { dx: 4, dy: -3, atraso: 0.46 },
]

const n = (v: number) => Number(v.toFixed(2))

/** Jato afinando enquanto cai (mais grosso no alto), com a ponta arredondada e a cauda fina acima do topo. */
function caminhoJato(x: number, topo: number, base: number, e: number): string {
  const cauda = topo - CAUDA * e
  const curva = cauda + CAUDA * e * 0.6
  const y = (fracao: number) => n(topo + (base - topo) * fracao)
  return [
    `M${n(x - 0.3 * e)} ${n(cauda)}`,
    `C${n(x - 0.8 * e)} ${n(curva)} ${n(x - 1.7 * e)} ${n(topo - 2 * e)} ${n(x - 1.6 * e)} ${n(topo)}`,
    `C${n(x - 1.45 * e)} ${y(0.45)} ${n(x - 0.95 * e)} ${y(0.78)} ${n(x - 0.95 * e)} ${n(base)}`,
    `Q${n(x)} ${n(base + 1.4 * e)} ${n(x + 0.95 * e)} ${n(base)}`,
    `C${n(x + 0.95 * e)} ${y(0.78)} ${n(x + 1.45 * e)} ${y(0.45)} ${n(x + 1.6 * e)} ${n(topo)}`,
    `C${n(x + 1.7 * e)} ${n(topo - 2 * e)} ${n(x + 0.8 * e)} ${n(curva)} ${n(x + 0.3 * e)} ${n(cauda)}`,
    'Z',
  ].join('')
}

/** Reflexo fino escorrendo pela lateral do jato. */
function caminhoBrilho(x: number, topo: number, base: number, e: number): string {
  const y = (fracao: number) => n(topo + (base - topo) * fracao)
  return `M${n(x - 0.55 * e)} ${n(topo)}C${n(x - 0.5 * e)} ${y(0.45)} ${n(x - 0.35 * e)} ${y(0.78)} ${n(x - 0.33 * e)} ${n(base - e)}`
}

const atraso = (segundos: number): CSSProperties => ({ animationDelay: `${segundos}s` })

interface CafeServidoProps {
  tipo: TipoArte
}

/** Camada decorativa por cima da prévia (não recebe toque nem clique). Só existe para os produtos com cena. */
export function CafeServido({ tipo }: CafeServidoProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const cena = CENAS[arteBase(tipo)]
  if (!cena) return null

  const { boca, escala: e, topoJato: topo } = cena
  // Superfície do café: a própria boca, mais abaixo (o recipiente é reto, então a elipse é a mesma).
  const { cx, rx, ry } = boca
  const cy = boca.cy + cena.abaixoDaBorda
  // Cai um pouco à esquerda do centro (o cabo fica à direita).
  const xQueda = n(cx - rx * 0.1)
  // O jato desce até a borda da frente: abaixo da superfície, a metade da frente do café o cobre.
  const base = n(boca.cy + boca.ry * Math.sqrt(1 - ((xQueda - cx) / rx) ** 2))
  const fimDoSurgir = Math.min(0.5, (DESVANECER * e) / (base - topo))

  const superficie = (
    <>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id}-liquido)`} />
      <ellipse
        className={styles.crema}
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="none"
        stroke={CREMA}
        strokeOpacity="0.75"
        strokeWidth={n(0.9 * e)}
      />
    </>
  )

  return (
    <svg
      className={styles.camada}
      style={{ '--escala': e, '--subida': `${cena.subida}px` } as CSSProperties}
      viewBox={`0 0 ${cena.largura} ${cena.altura}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={`${id}-boca`}>
          <ellipse cx={cx} cy={boca.cy} rx={rx} ry={ry} />
        </clipPath>
        {/* Metade da frente da superfície (usada dentro do grupo que sobe, então sobe junto) */}
        <clipPath id={`${id}-frente`}>
          <rect x={n(cx - rx - 2 * e)} y={cy} width={n(2 * rx + 4 * e)} height={n(ry + 2 * e)} />
        </clipPath>
        {/* O jato surge suave no alto e é cortado na borda da frente (as gotas também) */}
        <linearGradient id={`${id}-surgir`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={BRANCO} stopOpacity="0" />
          <stop offset={n(fimDoSurgir)} stopColor={BRANCO} />
        </linearGradient>
        <mask id={`${id}-queda`} maskUnits="userSpaceOnUse" x="0" y={topo} width={cena.largura} height={base - topo}>
          <rect x="0" y={topo} width={cena.largura} height={base - topo} fill={`url(#${id}-surgir)`} />
        </mask>
        <linearGradient id={`${id}-jato`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={CAFE_ESCURO} />
          <stop offset="0.3" stopColor={CAFE_CLARO} />
          <stop offset="0.55" stopColor={CAFE_MEDIO} />
          <stop offset="1" stopColor={CAFE_ESCURO} />
        </linearGradient>
        <radialGradient id={`${id}-liquido`} cx="0.4" cy="0.4" r="0.65">
          <stop offset="0" stopColor={CAFE_CLARO} />
          <stop offset="0.55" stopColor={CAFE_MEDIO} />
          <stop offset="1" stopColor={CAFE_ESCURO} />
        </radialGradient>
      </defs>

      {/* Café na boca: sobe um pouco enquanto o jato cai, cortado pela borda. Fica atrás do jato. */}
      <g clipPath={`url(#${id}-boca)`}>
        <g className={styles.liquido}>{superficie}</g>
      </g>

      {/* Jato: desce de cima, segura cerca de 1 s e se solta */}
      <g mask={`url(#${id}-queda)`}>
        <g className={styles.jato}>
          <path d={caminhoJato(xQueda, topo, base, e)} fill={`url(#${id}-jato)`} />
          <path
            className={styles.brilho}
            d={caminhoBrilho(xQueda, topo, base, e)}
            fill="none"
            stroke={BRANCO}
            strokeOpacity="0.35"
            strokeWidth={n(0.35 * e)}
            strokeLinecap="round"
          />
        </g>
      </g>

      {/* Por cima do jato: a metade da frente do café (o jato "entra" nele), ondas e espuma no nível atual */}
      <g clipPath={`url(#${id}-boca)`}>
        <g className={styles.liquido}>
          <g clipPath={`url(#${id}-frente)`}>{superficie}</g>
        </g>
        <ellipse
          className={styles.reflexo}
          cx={n(cx - rx * 0.4)}
          cy={n(cy - ry * 0.15)}
          rx={n(rx * 0.2)}
          ry={n(ry * 0.26)}
          fill={BRANCO}
          fillOpacity="0.3"
        />
        <g className={styles.nivel}>
          {ONDAS.map((segundos) => (
            <ellipse
              key={segundos}
              className={styles.onda}
              style={atraso(segundos)}
              cx={xQueda}
              cy={cy}
              rx={n(rx * 0.28)}
              ry={n(ry * 0.28)}
              fill="none"
              stroke={ESPUMA}
              strokeWidth="1.1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <ellipse
            className={styles.impacto}
            cx={xQueda}
            cy={cy}
            rx={n(1.7 * e)}
            ry={n(0.65 * e)}
            fill={ESPUMA}
            fillOpacity="0.85"
          />
        </g>
      </g>

      {/* Gotas do primeiro contato, saltando do nível em que o café está (somem atrás da borda da frente) */}
      <g mask={`url(#${id}-queda)`}>
        <g className={styles.nivel}>
          {RESPINGOS.map((r, i) => (
            <circle
              key={i}
              className={styles.respingo}
              style={{ ...atraso(r.atraso), '--dx': `${n(r.dx * e)}px`, '--dy': `${n(r.dy * e)}px` } as CSSProperties}
              cx={xQueda}
              cy={n(cy - 0.3 * e)}
              r={n(0.55 * e)}
              fill={CAFE_MEDIO}
            />
          ))}
        </g>
      </g>
    </svg>
  )
}
