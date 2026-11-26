import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import styles from './UnfoldAccordion.module.css'

export interface UnfoldAccordionItem {
  id: string
  title: string
  subtitle?: string
  content: ReactNode
}

interface UnfoldAccordionProps {
  items?: UnfoldAccordionItem[]
  /** Permite vários itens abertos ao mesmo tempo. */
  allowMultiple?: boolean
  /** Ids dos itens abertos na primeira renderização. */
  defaultOpen?: string[]
  className?: string
}

const MOLA = { type: 'spring', stiffness: 380, damping: 36, mass: 0.9 } as const

/** Acordeão em que o chevron gira 180° junto com a altura e o conteúdo sobe para fechar o vão (um só movimento). */
export function UnfoldAccordion({ items = [], allowMultiple = false, defaultOpen = [], className }: UnfoldAccordionProps) {
  const base = useId()
  const reduzir = useReducedMotion()
  const [abertos, setAbertos] = useState<string[]>(() => (allowMultiple ? defaultOpen : defaultOpen.slice(0, 1)))

  function alternar(id: string) {
    setAbertos((atual) => {
      if (atual.includes(id)) return atual.filter((x) => x !== id)
      return allowMultiple ? [...atual, id] : [id]
    })
  }

  // Setas, Home e End movem o foco entre os cabeçalhos (Enter/Espaço já alternam por ser <button>).
  function aoTeclar(e: KeyboardEvent<HTMLButtonElement>) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    const botoes = Array.from(
      e.currentTarget.closest('[data-unfold]')?.querySelectorAll<HTMLButtonElement>('button[data-unfold-gatilho]') ?? [],
    )
    const i = botoes.indexOf(e.currentTarget)
    if (i < 0) return
    e.preventDefault()
    const destino =
      e.key === 'Home' ? 0 : e.key === 'End' ? botoes.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + botoes.length) % botoes.length
    botoes[destino]?.focus()
  }

  const transicao = reduzir ? { duration: 0 } : MOLA

  return (
    <div className={[styles.raiz, className].filter(Boolean).join(' ')} data-unfold>
      {items.map((item) => {
        const aberto = abertos.includes(item.id)
        const idGatilho = `${base}-g-${item.id}`
        const idPainel = `${base}-p-${item.id}`
        return (
          <div key={item.id} className={styles.item} data-aberto={aberto}>
            <h3 className={styles.titulo}>
              <button
                type="button"
                id={idGatilho}
                className={styles.gatilho}
                aria-expanded={aberto}
                aria-controls={idPainel}
                data-unfold-gatilho
                onClick={() => alternar(item.id)}
                onKeyDown={aoTeclar}
              >
                <span className={styles.textos}>
                  {item.subtitle && <span className={styles.subtitulo}>{item.subtitle}</span>}
                  <span className={styles.rotulo}>{item.title}</span>
                </span>
                <motion.span
                  className={styles.chevron}
                  aria-hidden="true"
                  animate={{ rotate: aberto ? 180 : 0 }}
                  transition={transicao}
                >
                  <ChevronDown size={20} strokeWidth={2} />
                </motion.span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {aberto && (
                <motion.div
                  key="painel"
                  id={idPainel}
                  role="region"
                  aria-labelledby={idGatilho}
                  className={styles.painel}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={transicao}
                >
                  <motion.div
                    className={styles.conteudo}
                    initial={{ y: reduzir ? 0 : 14 }}
                    animate={{ y: 0 }}
                    exit={{ y: reduzir ? 0 : -14 }}
                    transition={transicao}
                  >
                    {item.content}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}
