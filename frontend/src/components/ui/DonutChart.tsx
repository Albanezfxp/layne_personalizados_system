import { useEffect, useId, useMemo, useState } from 'react'
import { animate, motion, useMotionValue, useReducedMotion } from 'framer-motion'
import styles from './DonutChart.module.css'

export interface DonutDatum {
  label: string
  value: number
  /** Qualquer cor CSS, inclusive `var(--token)`. */
  color?: string
}

export interface DonutChartProps {
  data: DonutDatum[]
  variant?: 'donut' | 'semi'
  /** Maior diâmetro em px; o gráfico encolhe para caber em containers estreitos. */
  size?: number
  /** Espessura do anel em px. */
  thickness?: number
  centerLabel?: string
  formatValue?: (n: number) => string
  showLegend?: boolean
  animated?: boolean
  ariaLabel?: string
  className?: string
}

const PALETA = ['#6366f1', '#06b6d4', '#f59e0b', '#ec4899', '#10b981', '#8b5cf6']
/** Espaço entre fatias, no comprimento do traço. */
const VAO = 2

const formatoPadrao = new Intl.NumberFormat('pt-BR')

/** Número central que interpola até o valor novo. */
function NumeroAnimado({ valor, formatar, animado }: { valor: number; formatar: (n: number) => string; animado: boolean }) {
  const mv = useMotionValue(valor)
  const [texto, setTexto] = useState(() => formatar(valor))

  useEffect(() => {
    const controle = animate(mv, valor, animado ? { duration: 0.5, ease: [0.23, 1, 0.32, 1] } : { duration: 0 })
    const parar = mv.on('change', (v) => setTexto(formatar(Math.round(v))))
    return () => {
      controle.stop()
      parar()
    }
  }, [valor, animado, formatar, mv])

  return <>{texto}</>
}

export function DonutChart({
  data,
  variant = 'donut',
  size = 240,
  thickness = 16,
  centerLabel = 'Total',
  formatValue,
  showLegend = true,
  animated = true,
  ariaLabel,
  className = '',
}: DonutChartProps) {
  const reduzir = useReducedMotion()
  const animar = animated && !reduzir
  const idBase = useId()
  const formatar = useMemo(() => formatValue ?? ((n: number) => formatoPadrao.format(n)), [formatValue])
  const [ocultas, setOcultas] = useState<Set<string>>(new Set())
  const [ativa, setAtiva] = useState<string | null>(null)

  const itens = data.map((d, i) => ({ ...d, cor: d.color ?? PALETA[i % PALETA.length] }))
  const visiveis = itens.filter((d) => !ocultas.has(d.label) && d.value > 0)
  const totalVisivel = visiveis.reduce((s, d) => s + d.value, 0)
  const totalGeral = itens.reduce((s, d) => s + d.value, 0)

  const semi = variant === 'semi'
  const raio = (size - thickness) / 2
  const centro = size / 2
  const circ = 2 * Math.PI * raio
  const comprimentoTotal = semi ? circ / 2 : circ
  const altura = semi ? size / 2 + thickness / 2 : size

  const fatias = itens.map((d, i) => {
    const visivel = !ocultas.has(d.label) && d.value > 0 && totalVisivel > 0
    const parte = visivel ? (d.value / totalVisivel) * comprimentoTotal : 0
    const inicio = itens.slice(0, i).reduce((soma, x) => {
      const v = !ocultas.has(x.label) && x.value > 0 && totalVisivel > 0
      return soma + (v ? (x.value / totalVisivel) * comprimentoTotal : 0)
    }, 0)
    return { ...d, visivel, traco: visivel ? Math.max(parte - (visiveis.length > 1 ? VAO : 0), 0) : 0, inicio }
  })

  const emDestaque = ativa ? itens.find((d) => d.label === ativa) : null
  const valorCentral = emDestaque ? emDestaque.value : totalVisivel
  const rotuloCentral = emDestaque ? emDestaque.label : centerLabel

  const resumo = itens.map((d) => `${d.label}: ${formatar(d.value)}`).join(', ')
  const descricao = ariaLabel ?? `${centerLabel} ${formatar(totalGeral)}. ${resumo}`

  function alternar(label: string) {
    setOcultas((atual) => {
      const novo = new Set(atual)
      if (novo.has(label)) novo.delete(label)
      else if (itens.filter((d) => !novo.has(d.label)).length > 1) novo.add(label) // mantém ao menos uma fatia
      return novo
    })
  }

  const rotacao = semi ? 180 : -90
  const transicao = animar ? { duration: 0.6, ease: [0.23, 1, 0.32, 1] as const } : { duration: 0 }

  return (
    <div className={`${styles.grafico} ${className}`.trim()}>
      <div className={styles.anel} style={{ maxWidth: size, aspectRatio: `${size} / ${altura}` }}>
        <svg viewBox={`0 0 ${size} ${altura}`} role="img" aria-label={descricao} className={styles.svg}>
          <g transform={`rotate(${rotacao} ${centro} ${centro})`} fill="none" strokeWidth={thickness}>
            <circle
              className={styles.trilho}
              cx={centro}
              cy={centro}
              r={raio}
              strokeDasharray={semi ? `${comprimentoTotal} ${circ}` : undefined}
              strokeLinecap="butt"
            />
            {fatias.map((f) => (
              <motion.circle
                key={`${idBase}-${f.label}`}
                className={styles.fatia}
                cx={centro}
                cy={centro}
                r={raio}
                stroke={f.cor}
                strokeLinecap="butt"
                data-apagada={ativa !== null && ativa !== f.label}
                // Todo valor de `animate` precisa de partida aqui: o que faltar, o framer-motion lê
                // do estilo computado e força um layout logo depois de o painel renderizar.
                initial={
                  animar
                    ? { strokeDasharray: `0 ${circ}`, strokeDashoffset: -f.inicio, opacity: f.visivel ? 1 : 0 }
                    : false
                }
                animate={{
                  strokeDasharray: `${f.traco} ${circ}`,
                  strokeDashoffset: -f.inicio,
                  opacity: f.visivel ? 1 : 0,
                }}
                transition={transicao}
                onPointerEnter={() => f.visivel && setAtiva(f.label)}
                onPointerLeave={() => setAtiva(null)}
              />
            ))}
          </g>
        </svg>
        <div className={styles.centro} data-semi={semi} aria-hidden="true">
          <span className={styles.valor}>
            <NumeroAnimado valor={valorCentral} formatar={formatar} animado={animar} />
          </span>
          <span className={styles.rotuloCentral}>{rotuloCentral}</span>
        </div>
      </div>

      {showLegend && (
        <ul className={styles.legenda}>
          {itens.map((d) => {
            const oculta = ocultas.has(d.label)
            return (
              <li key={d.label} data-apagada={ativa !== null && ativa !== d.label}>
                <button
                  type="button"
                  className={styles.item}
                  aria-pressed={!oculta}
                  data-oculta={oculta}
                  title={oculta ? `Mostrar ${d.label}` : `Ocultar ${d.label}`}
                  onPointerEnter={() => !oculta && setAtiva(d.label)}
                  onPointerLeave={() => setAtiva(null)}
                  onFocus={() => !oculta && setAtiva(d.label)}
                  onBlur={() => setAtiva(null)}
                  onClick={() => alternar(d.label)}
                >
                  <span className={styles.amostra} style={{ background: d.cor }} aria-hidden="true" />
                  <span className={styles.rotulo}>{d.label}</span>
                  <span className={styles.quantidade}>{formatar(d.value)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
