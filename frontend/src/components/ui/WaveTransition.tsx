import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import styles from './WaveTransition.module.css'

/*
 * Transição "onda de luz" entre duas vistas (EasyUI Wave Transition, versão própria).
 * A vista `revealedContent` é revelada por uma máscara que cresce a partir do centro do elemento
 * `source`; na borda da máscara viaja uma faixa de cor refratada com um fio de brilho.
 * `type` muda o formato da frente da onda. A volta (revealed → false) é 25% mais rápida.
 * Com prefers-reduced-motion a troca é direta (sem animação).
 */

export type WaveType = 'vertical' | 'horizontal' | 'center'
export type WavePaletteName = 'colorful' | 'rainbow' | 'ocean' | 'sunset' | 'green' | 'mono'
export type WavePalette = WavePaletteName | [string, string, string]

const PALETAS: Record<WavePaletteName, string[]> = {
  colorful: ['#ff4d8d', '#ffb02e', '#35d6a4', '#4da3ff', '#a66bff', '#ff4d8d'],
  rainbow: ['#ff4d4d', '#ffd24d', '#5be37d', '#4dc3ff', '#b36bff', '#ff4d4d'],
  ocean: ['#0ea5e9', '#22d3ee', '#2dd4bf', '#38bdf8', '#6366f1', '#0ea5e9'],
  sunset: ['#ff7a45', '#ff4d8d', '#c13584', '#ffb347', '#ff7a45'],
  green: ['#16a34a', '#4ade80', '#a3e635', '#2dd4bf', '#16a34a'],
  mono: ['#ffffff', '#9ca3af', '#e5e7eb', '#6b7280', '#ffffff'],
}

export interface WaveTransitionProps {
  revealed: boolean
  revealedContent: ReactNode
  children: ReactNode
  type?: WaveType
  source?: RefObject<HTMLElement | null>
  palette?: WavePalette
  /** Duração da onda de ida, em segundos. A volta leva 75% disso. */
  duration?: number
  /** Conteúdo fixo por cima das duas vistas (ex.: o botão que dispara a onda). */
  overlay?: ReactNode
  onFinish?: (revealed: boolean) => void
  className?: string
}

interface Geometria {
  largura: number
  altura: number
  x: number
  y: number
  alcance: number
}

const PROPORCAO_FAIXA = 0.2

export function WaveTransition({
  revealed,
  revealedContent,
  children,
  type = 'vertical',
  source,
  palette = 'colorful',
  duration = 1.1,
  overlay,
  onFinish,
  className,
}: WaveTransitionProps) {
  const menosMovimento = useMediaQuery('(prefers-reduced-motion: reduce)')
  const raiz = useRef<HTMLDivElement>(null)
  const progresso = useMotionValue(revealed ? 1 : 0)
  const [animando, setAnimando] = useState(false)
  const [geo, setGeo] = useState<Geometria>({ largura: 1, altura: 1, x: 0, y: 0, alcance: 1 })
  const ultimo = useRef(revealed)
  const aoFinalizar = useRef(onFinish)
  useLayoutEffect(() => {
    aoFinalizar.current = onFinish
  })

  // Mede o contêiner e o centro de `source` (relativo ao contêiner) antes de cada onda.
  // Sem `source`, a onda abre no meio da parte visível (o contêiner pode ser bem mais alto que a tela).
  function medir(): Geometria {
    const caixa = raiz.current?.getBoundingClientRect()
    const largura = Math.max(caixa?.width ?? 1, 1)
    const altura = Math.max(caixa?.height ?? 1, 1)
    const alvo = source?.current?.getBoundingClientRect()
    const x = alvo && caixa ? alvo.left - caixa.left + alvo.width / 2 : largura / 2
    const y = alvo && caixa ? alvo.top - caixa.top + alvo.height / 2 : type === 'vertical' ? 0 : Math.min(altura, window.innerHeight) / 2
    const dx = Math.max(x, largura - x)
    const dy = Math.max(y, altura - y)
    const alcance = type === 'center' ? Math.hypot(dx, dy) : type === 'vertical' ? dy : dx
    return { largura, altura, x, y, alcance }
  }

  // Liga a onda no mesmo render em que `revealed` muda: num efeito, haveria um quadro com a vista
  // antiga desmontada, e ela voltaria remontada (repetindo as próprias animações de entrada).
  const [anterior, setAnterior] = useState(revealed)
  if (anterior !== revealed) {
    setAnterior(revealed)
    if (!menosMovimento) setAnimando(true)
  }

  // Layout effect: a geometria é medida antes do primeiro quadro da onda.
  useLayoutEffect(() => {
    if (ultimo.current === revealed) return
    ultimo.current = revealed
    if (menosMovimento) {
      progresso.set(revealed ? 1 : 0)
      aoFinalizar.current?.(revealed)
      return
    }
    setGeo(medir())
    const controle = animate(progresso, revealed ? 1 : 0, {
      duration: revealed ? duration : duration * 0.75,
      ease: [0.65, 0, 0.35, 1],
      onComplete: () => {
        setAnimando(false)
        aoFinalizar.current?.(revealed)
      },
    })
    return () => controle.stop()
    // medir só lê refs e props estáveis durante a onda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed, menosMovimento, duration, progresso])

  const faixa = geo.alcance * PROPORCAO_FAIXA + 24
  // Raio atual da frente da onda: de 0 até cobrir tudo (alcance + faixa).
  const raio = useTransform(progresso, (p) => Math.max(p * (geo.alcance + faixa), 0.01))

  /** Início do gradiente com o formato da frente: círculo (center) ou elipse achatada (vertical/horizontal). */
  function forma(r: number) {
    const rx = type === 'vertical' ? geo.largura * 3 : r
    const ry = type === 'horizontal' ? geo.altura * 3 : r
    return `radial-gradient(ellipse ${rx.toFixed(1)}px ${ry.toFixed(1)}px at ${geo.x.toFixed(1)}px ${geo.y.toFixed(1)}px,`
  }

  // Paradas em % do raio que avança (a elipse tem o raio do avanço como eixo variável).
  const pct = (px: number, r: number) => `${Math.max((px / r) * 100, 0).toFixed(2)}%`

  const mascara = useTransform(raio, (r) => `${forma(r)} #000 0%, #000 ${pct(r - faixa * 0.5, r)}, transparent 100%)`)
  // A vista de baixo recebe o recorte inverso: as duas não têm fundo e apareceriam misturadas.
  const mascaraInversa = useTransform(raio, (r) => `${forma(r)} transparent 0%, transparent ${pct(r - faixa * 0.5, r)}, #000 100%)`)
  const refracao = useTransform(
    raio,
    (r) => `${forma(r)} transparent ${pct(r - faixa, r)}, #000 ${pct(r - faixa * 0.35, r)}, transparent 100%)`,
  )
  const brilho = useTransform(
    raio,
    (r) => `${forma(r)} transparent ${pct(r - faixa * 0.28, r)}, #000 ${pct(r - faixa * 0.1, r)}, transparent 99%)`,
  )
  const opacidade = useTransform(progresso, [0, 0.05, 0.92, 1], [0, 1, 1, 0])

  const cores = Array.isArray(palette) ? [...palette, palette[0]] : PALETAS[palette]
  const estiloCores = {
    '--onda-conico': `conic-gradient(from 0deg at ${geo.x}px ${geo.y}px, ${cores.join(', ')})`,
  } as CSSProperties

  // Em repouso só a vista atual existe; durante a onda as duas se empilham.
  const mostraBase = animando || !revealed
  const mostraRevelada = animando || revealed

  return (
    <div
      ref={raiz}
      className={[styles.raiz, className].filter(Boolean).join(' ')}
      style={estiloCores}
      data-estado={revealed ? 'revelada' : 'inicial'}
    >
      <div className={styles.pilha}>
        {mostraBase && (
          <motion.div
            className={styles.vista}
            inert={revealed || undefined}
            aria-hidden={revealed || undefined}
            style={animando ? { maskImage: mascaraInversa, WebkitMaskImage: mascaraInversa } : undefined}
          >
            {children}
          </motion.div>
        )}
        {mostraRevelada && (
          <motion.div
            className={styles.vista}
            inert={!revealed || undefined}
            aria-hidden={!revealed || undefined}
            style={animando ? { maskImage: mascara, WebkitMaskImage: mascara } : undefined}
          >
            {revealedContent}
          </motion.div>
        )}
        {animando && (
          <>
            <motion.div
              className={styles.refracao}
              aria-hidden="true"
              style={{ maskImage: refracao, WebkitMaskImage: refracao, opacity: opacidade }}
            />
            <motion.div
              className={styles.brilho}
              aria-hidden="true"
              style={{ maskImage: brilho, WebkitMaskImage: brilho, opacity: opacidade }}
            />
          </>
        )}
      </div>
      {overlay && <div className={styles.overlay}>{overlay}</div>}
    </div>
  )
}
