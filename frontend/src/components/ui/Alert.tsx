import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Info, OctagonAlert, X } from 'lucide-react'
import { useState, type HTMLAttributes, type ReactNode } from 'react'
import styles from './Alert.module.css'

export type AlertTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'role'> {
  /** Cor e nível de severidade. */
  tone?: AlertTone
  /** Ícone próprio; `false` remove o ícone. */
  icon?: ReactNode | false
  /** Mostra o botão de fechar. */
  dismissible?: boolean
  /** Chamado depois que a animação de colapso termina. */
  onDismiss?: () => void
  /** Elemento à direita (ex.: botão de ação). */
  action?: ReactNode
  className?: string
}

const ICONES: Record<AlertTone, ReactNode> = {
  neutral: <Info size={18} />,
  info: <Info size={18} />,
  success: <CheckCircle2 size={18} />,
  warning: <AlertTriangle size={18} />,
  danger: <OctagonAlert size={18} />,
}

/** Alerta/aviso com colapso suave em altura e opacidade ao fechar. */
export function Alert({
  tone = 'neutral',
  icon,
  dismissible = false,
  onDismiss,
  action,
  className,
  children,
  ...resto
}: AlertProps) {
  const [aberto, setAberto] = useState(true)
  const reduzir = useReducedMotion()
  const urgente = tone === 'danger' || tone === 'warning'

  return (
    <AnimatePresence initial={false} onExitComplete={onDismiss}>
      {aberto && (
        <motion.div
          className={styles.envoltorio}
          initial={false}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: reduzir ? 0 : 0.2, ease: [0.23, 1, 0.32, 1] }}
        >
          <div
            {...resto}
            role={urgente ? 'alert' : 'status'}
            className={[styles.alerta, styles[tone], className].filter(Boolean).join(' ')}
          >
            {icon !== false && (
              <span className={styles.icone} aria-hidden="true">
                {icon ?? ICONES[tone]}
              </span>
            )}
            <div className={styles.conteudo}>{children}</div>
            {action && <div className={styles.acao}>{action}</div>}
            {dismissible && (
              <button type="button" className={styles.fechar} aria-label="Fechar aviso" onClick={() => setAberto(false)}>
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function AlertTitle({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p {...props} className={[styles.titulo, className].filter(Boolean).join(' ')} />
}

export function AlertDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p {...props} className={[styles.descricao, className].filter(Boolean).join(' ')} />
}
