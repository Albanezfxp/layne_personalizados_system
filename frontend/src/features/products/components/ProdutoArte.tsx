import { useId, type ReactNode } from 'react'
import type { CorProduto, TipoArte } from '../../../types/produto'
import { contraste, misturar } from '../../../utils/cor'
import { cx } from '../../../utils/texto'
import styles from './ProdutoArte.module.css'

/*
 * Placeholders vetoriais dos produtos (sem imagens externas), em viewBox 160 x 160.
 * Serão trocados pelas fotos reais; a área de impressão marcada aqui antecipa o template do editor 2D.
 */

interface Area {
  x: number
  y: number
  w: number
  h: number
}

const AREAS: Record<TipoArte, Area | null> = {
  caneca: { x: 52, y: 66, w: 44, h: 52 },
  'caneca-chope': { x: 56, y: 44, w: 36, h: 62 },
  xicara: { x: 60, y: 90, w: 36, h: 20 },
  'xicara-cha': { x: 52, y: 84, w: 52, h: 20 },
  'copo-long': { x: 64, y: 44, w: 32, h: 62 },
  'copo-termico': { x: 62, y: 60, w: 36, h: 50 },
  'copo-twister': { x: 64, y: 74, w: 32, h: 40 },
  taca: { x: 56, y: 37, w: 48, h: 30 },
  squeeze: { x: 64, y: 64, w: 32, h: 54 },
  garrafa: { x: 66, y: 58, w: 28, h: 62 },
  caixa: null,
}

/** Sombra no chão: [raio horizontal, centro vertical]. */
const SOMBRA: Record<TipoArte, [number, number]> = {
  caneca: [38, 131],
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
}

const TRANSLUCIDOS = new Set<TipoArte>(['caneca-chope', 'copo-long', 'copo-twister', 'taca'])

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
  opacidade: number
}

function criarPaleta(tipo: TipoArte, cor: CorProduto): Paleta {
  const translucido = TRANSLUCIDOS.has(tipo)
  return {
    base: cor.hex,
    sombra: misturar(cor.hex, PRETO, 0.18),
    interior: misturar(cor.hex, PRETO, 0.34),
    tampa: misturar(cor.hex, PRETO, 0.5),
    opacidade: translucido ? (cor.translucida ? 0.9 : 0.8) : 1,
  }
}

function desenhar(tipo: TipoArte, p: Paleta): ReactNode {
  switch (tipo) {
    case 'caneca':
      return (
        <>
          <path d="M104 68h7a13 13 0 0 1 13 13v10a13 13 0 0 1-13 13h-7" fill="none" stroke={p.sombra} strokeWidth="8" strokeLinecap="round" />
          <path d="M42 54v69a7 7 0 0 0 7 7h50a7 7 0 0 0 7-7V54z" fill={p.base} {...CONTORNO} />
          <ellipse cx="74" cy="54" rx="32" ry="5.5" fill={p.interior} stroke={p.base} strokeWidth="2.5" />
          <ellipse cx="74" cy="54" rx="33.3" ry="6.8" fill="none" {...CONTORNO} />
          <rect x="47" y="62" width="4" height="58" rx="2" fill={BRANCO} opacity="0.32" />
          <rect x="99" y="60" width="3.5" height="62" rx="1.75" fill={PRETO} opacity="0.07" />
        </>
      )
    case 'caneca-chope':
      return (
        <>
          <path d="M101 50h9a12 12 0 0 1 12 12v34a12 12 0 0 1-12 12h-9" fill="none" stroke={p.sombra} strokeWidth="8" strokeLinecap="round" />
          <path d="M46 30h56l-1.6 94a8 8 0 0 1-8 8H55.6a8 8 0 0 1-8-8z" fill={p.base} fillOpacity={p.opacidade} {...CONTORNO} />
          <path d="M47.7 116h52.6l-.1 8a8 8 0 0 1-8 8H55.8a8 8 0 0 1-8-8z" fill={p.sombra} opacity="0.35" />
          <ellipse cx="74" cy="30" rx="28" ry="4.5" fill={BRANCO} fillOpacity="0.6" {...CONTORNO} />
          <rect x="51" y="38" width="3.5" height="72" rx="1.75" fill={BRANCO} opacity="0.55" />
        </>
      )
    case 'xicara':
      return (
        <>
          <ellipse cx="78" cy="128" rx="46" ry="9" fill={p.base} {...CONTORNO} />
          <ellipse cx="78" cy="126.5" rx="30" ry="5" fill={p.sombra} opacity="0.35" />
          <path d="M102 90h4a8 8 0 0 1 0 16h-6" fill="none" stroke={p.sombra} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M52 84h52v8c0 18-11.5 31-26 31S52 110 52 92z" fill={p.base} {...CONTORNO} />
          <ellipse cx="78" cy="84" rx="26" ry="4.5" fill={p.interior} stroke={p.base} strokeWidth="2" />
          <rect x="56" y="90" width="3.5" height="20" rx="1.75" fill={BRANCO} opacity="0.32" />
        </>
      )
    case 'xicara-cha':
      return (
        <>
          <ellipse cx="78" cy="126" rx="54" ry="10" fill={p.base} {...CONTORNO} />
          <ellipse cx="78" cy="124.5" rx="36" ry="6" fill={p.sombra} opacity="0.3" />
          <path d="M114 84h3a10 10 0 0 1 0 20h-7" fill="none" stroke={p.sombra} strokeWidth="6" strokeLinecap="round" />
          <path d="M40 76h76l-1 10c-2.5 20-17 32-37 32S43.5 106 41 86z" fill={p.base} {...CONTORNO} />
          <ellipse cx="78" cy="76" rx="38" ry="6" fill={p.interior} stroke={p.base} strokeWidth="2.5" />
          <rect x="45" y="84" width="3.5" height="18" rx="1.75" fill={BRANCO} opacity="0.32" />
        </>
      )
    case 'copo-long':
      return (
        <>
          <path d="M54 26h52l-5 102a5 5 0 0 1-5 4.6H64a5 5 0 0 1-5-4.6z" fill={p.base} fillOpacity={p.opacidade} {...CONTORNO} />
          <path d="M58.5 116h43l-.6 12a5 5 0 0 1-5 4.6H64a5 5 0 0 1-5-4.6z" fill={p.sombra} opacity="0.35" />
          <ellipse cx="80" cy="26" rx="26" ry="4.5" fill={BRANCO} fillOpacity="0.55" {...CONTORNO} />
          <rect x="58.5" y="34" width="3.5" height="78" rx="1.75" fill={BRANCO} opacity="0.45" />
        </>
      )
    case 'copo-termico':
      return (
        <>
          <path d="M49 46h62l-7 80a6 6 0 0 1-6 5.5H62a6 6 0 0 1-6-5.5z" fill={p.base} {...CONTORNO} />
          <rect x="49.4" y="46" width="61.2" height="5" fill={ACO} />
          <path d="M51 34h58a3 3 0 0 1 3 3v9H48v-9a3 3 0 0 1 3-3z" fill={p.tampa} {...CONTORNO} />
          <rect x="90" y="30.5" width="13" height="5" rx="2.5" fill={p.tampa} />
          <rect x="55" y="57" width="4" height="64" rx="2" fill={BRANCO} opacity="0.3" />
        </>
      )
    case 'copo-twister':
      return (
        <>
          <path d="M90 54 103 16" fill="none" stroke={p.sombra} strokeWidth="5" strokeLinecap="round" />
          <path d="M50 61a30 22 0 0 1 60 0z" fill={BRANCO} fillOpacity="0.6" {...CONTORNO} />
          <path d="M52 64h56l-6 62a6 6 0 0 1-6 5.5H64a6 6 0 0 1-6-5.5z" fill={p.base} fillOpacity={p.opacidade} {...CONTORNO} />
          <rect x="48" y="58" width="64" height="7" rx="3.5" fill={p.sombra} />
          <path d="M61 121c12 4.5 26 4.5 38 0" fill="none" stroke={BRANCO} strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />
          <rect x="57" y="70" width="3.5" height="46" rx="1.75" fill={BRANCO} opacity="0.4" />
        </>
      )
    case 'taca':
      return (
        <>
          <ellipse cx="80" cy="128" rx="24" ry="5" fill={p.base} fillOpacity={p.opacidade} {...CONTORNO} />
          <rect x="77.5" y="86" width="5" height="40" fill={p.base} fillOpacity={p.opacidade} />
          <path d="M42 28h76c0 36-16 60-38 60S42 64 42 28z" fill={p.base} fillOpacity={p.opacidade} {...CONTORNO} />
          <ellipse cx="80" cy="28" rx="38" ry="5" fill={BRANCO} fillOpacity="0.55" {...CONTORNO} />
          <path d="M50 37c0 18 5 31 13 40" fill="none" stroke={BRANCO} strokeOpacity="0.55" strokeWidth="3.5" strokeLinecap="round" />
        </>
      )
    case 'squeeze':
      return (
        <>
          <rect x="73" y="7" width="14" height="20" rx="7" fill="none" stroke={ACO_ESCURO} strokeWidth="3" />
          <rect x="68" y="22" width="24" height="14" rx="4" fill={GRAFITE} />
          <path d="M70 36h20l6 10H64z" fill={p.sombra} />
          <path d="M56 60c0-8.8 7.2-14 16-14h16c8.8 0 16 5.2 16 14v62a10 10 0 0 1-10 10H66a10 10 0 0 1-10-10z" fill={p.base} {...CONTORNO} />
          <rect x="60" y="58" width="4" height="64" rx="2" fill={BRANCO} opacity="0.35" />
        </>
      )
    case 'garrafa':
      return (
        <>
          <rect x="63" y="14" width="34" height="22" rx="6" fill={p.tampa} {...CONTORNO} />
          <rect x="65" y="36" width="30" height="6" fill={ACO} />
          <path d="M58 54c0-6.6 5.4-12 12-12h20c6.6 0 12 5.4 12 12v72a8 8 0 0 1-8 8H66a8 8 0 0 1-8-8z" fill={p.base} {...CONTORNO} />
          <rect x="61.5" y="52" width="3.5" height="72" rx="1.75" fill={BRANCO} opacity="0.3" />
        </>
      )
    case 'caixa':
      return (
        <>
          <rect x="36" y="64" width="88" height="66" rx="3" fill={p.base} {...CONTORNO} />
          <rect x="32" y="50" width="96" height="18" rx="3" fill={misturar(p.base, BRANCO, 0.14)} {...CONTORNO} />
          <rect x="74" y="50" width="12" height="80" fill={ROSA_LOGO} />
          <ellipse cx="69" cy="43" rx="11" ry="6" transform="rotate(-24 69 43)" fill="none" stroke={ROSA_LOGO} strokeWidth="4" />
          <ellipse cx="91" cy="43" rx="11" ry="6" transform="rotate(24 91 43)" fill="none" stroke={ROSA_LOGO} strokeWidth="4" />
        </>
      )
  }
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
}

function Estampa({ area, idRecorte, texto, fantasma, tinta, fundo, mostrarArea }: EstampaProps) {
  const corTexto = tintaLegivel(tinta, fundo)
  const corArea = contraste(ROSA_LOGO, fundo) >= 2 ? 'var(--cor-marca)' : tintaLegivel(GRAFITE, fundo)
  const linhas = texto.trim() ? quebrarLinhas(texto) : []
  const maiorLinha = Math.max(1, ...linhas.map((l) => l.length))
  const tamanho = Math.min((area.w * 0.9) / (maiorLinha * 0.6), (area.h * 0.78) / (linhas.length * 1.1 || 1), 17)
  const entrelinha = tamanho * 1.1
  const centroX = area.x + area.w / 2
  const primeiraLinha = area.y + area.h / 2 - ((linhas.length - 1) * entrelinha) / 2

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
          style={{ stroke: corArea }}
        />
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
  /** Contorno tracejado da área de impressão. */
  mostrarArea?: boolean
}

export function ProdutoArte({
  tipo,
  cor,
  className,
  texto = '',
  textoFantasma = false,
  tinta = GRAFITE,
  mostrarArea = false,
}: ProdutoArteProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const paleta = criarPaleta(tipo, cor)
  const area = AREAS[tipo]
  const [sombraRx, sombraCy] = SOMBRA[tipo]
  const fundo = paleta.opacidade < 1 ? misturar(paleta.base, FUNDO_CARD, 1 - paleta.opacidade) : paleta.base

  return (
    <svg className={cx(styles.arte, className)} viewBox="0 0 160 160" aria-hidden="true" focusable="false">
      <ellipse cx="80" cy={sombraCy} rx={sombraRx} ry="4.5" fill="currentColor" opacity="0.1" />
      {desenhar(tipo, paleta)}
      {area && (mostrarArea || texto.trim()) && (
        <Estampa
          area={area}
          idRecorte={`area-${id}`}
          texto={texto}
          fantasma={textoFantasma}
          tinta={tinta}
          fundo={fundo}
          mostrarArea={mostrarArea}
        />
      )}
    </svg>
  )
}
