import { motion, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { useEffect } from 'react'
import styles from './AnimatedNumber.module.css'

/*
 * Número que rola dígito a dígito ao aparecer e a cada mudança.
 * Adaptado de Animated Number Morph (EasyUI, MIT, github.com/Surajmaurya1/easyui):
 * CSS Modules no lugar do Tailwind, formato pt-BR e rolagem já na entrada.
 */

interface AnimatedNumberProps {
  value: number
  /** Texto final, quando o padrão pt-BR não serve (ex.: centavos em reais). Ignora as opções de formato. */
  formatar?: (valor: number) => string
  decimals?: number
  prefix?: string
  suffix?: string
  useGrouping?: boolean
  /** Forma curta: 1,2 mil, 3,4 mi. */
  compact?: boolean
  stiffness?: number
  damping?: number
  className?: string
}

type Mola = { stiffness: number; damping: number }

const DIGITOS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

/** Coluna de 0 a 9: nasce no zero e rola até o dígito. */
function Coluna({ digito, stiffness, damping }: Mola & { digito: number }) {
  const mola = useSpring(0, { stiffness, damping, mass: 0.6 })
  const y = useTransform(mola, (atual) => `${-atual * 10}%`)

  useEffect(() => {
    mola.set(digito)
  }, [mola, digito])

  return (
    <span className={styles.coluna}>
      <motion.span className={styles.fita} style={{ y }}>
        {DIGITOS.map((n) => (
          <span key={n} className={styles.casa}>
            {n}
          </span>
        ))}
      </motion.span>
    </span>
  )
}

export function AnimatedNumber({
  value,
  formatar,
  decimals = 0,
  prefix = '',
  suffix = '',
  useGrouping = true,
  compact = false,
  stiffness = 170,
  damping = 22,
  className,
}: AnimatedNumberProps) {
  const semMovimento = useReducedMotion()
  const numero = formatar
    ? formatar(value)
    : new Intl.NumberFormat('pt-BR', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
        useGrouping,
        notation: compact ? 'compact' : 'standard',
      }).format(value)
  const texto = `${prefix}${numero}${suffix}`
  if (semMovimento) return <span className={className}>{texto}</span>

  const caracteres = [...texto]
  return (
    <span className={className}>
      {/* O leitor de tela ouve o valor pronto, não as colunas. */}
      <span className="sr-only">{texto}</span>
      <span className={styles.numero} aria-hidden="true">
        {caracteres.map((c, i) => {
          // A chave conta da direita: quando o número ganha um dígito, a unidade continua a mesma coluna.
          const chave = caracteres.length - i
          return /\d/.test(c) ? (
            <Coluna key={chave} digito={Number(c)} stiffness={stiffness} damping={damping} />
          ) : (
            <span key={chave} className={styles.casa}>
              {c}
            </span>
          )
        })}
      </span>
    </span>
  )
}
