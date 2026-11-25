import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { Icone } from './Icone'
import styles from './GooeyMenu.module.css'

/*
 * GooeyMenu: menu suspenso com painel flutuante animado por mola (framer-motion). Abre para baixo e vira
 * para cima quando falta espaço. Teclado: setas, Home/End, Enter/Espaço, Esc, Tab. Respeita reduced-motion.
 */

const MOLA = { type: 'spring', stiffness: 460, damping: 34, mass: 0.7 } as const
const ALTURA_MAX = 320

export interface GooeyMenuProps {
  options?: string[]
  value?: string
  defaultValue?: string
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  onSelect?: (option: string, index: number) => void
  /** Largura em px do painel e do gatilho padrão; sem ela o gatilho se ajusta ao conteúdo. */
  width?: number
  /** Conteúdo (não interativo) dentro do gatilho, como um avatar. */
  trigger?: ReactNode
  triggerLabel?: string
  triggerClassName?: string
  triggerStyle?: CSSProperties
  align?: 'start' | 'center' | 'end'
  optionClassName?: string | ((option: string, index: number) => string | undefined)
  className?: string
  /** Extras para uso em formulários. */
  id?: string
  disabled?: boolean
  'aria-describedby'?: string
  'aria-invalid'?: boolean
  /** Visual claro (campos de formulário) em vez do escuro padrão. */
  claro?: boolean
  /** Faz o gatilho ocupar toda a largura do container, no formato de campo. */
  bloco?: boolean
}

const PADRAO = ['Home', 'About', 'Projects', 'Contact', 'Book a call', 'Follow us']

export function GooeyMenu({
  options = PADRAO,
  value,
  defaultValue,
  open,
  defaultOpen = false,
  onOpenChange,
  onSelect,
  width,
  trigger,
  triggerLabel,
  triggerClassName,
  triggerStyle,
  align = 'start',
  optionClassName,
  className,
  id,
  disabled,
  claro,
  bloco,
  'aria-describedby': descritoPor,
  'aria-invalid': invalido,
}: GooeyMenuProps) {
  const reduzir = useReducedMotion()
  const idBase = useId()
  const idLista = `${idBase}-lista`

  const [valorInterno, setValorInterno] = useState(defaultValue ?? options[0])
  const [abertoInterno, setAbertoInterno] = useState(defaultOpen)
  const selecionado = value ?? valorInterno
  const aberto = open ?? abertoInterno
  const indiceSel = options.indexOf(selecionado)

  const [ativo, setAtivo] = useState(0)
  const [paraCima, setParaCima] = useState(false)
  const [ancoraFim, setAncoraFim] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const itens = useRef<(HTMLDivElement | null)[]>([])

  const mudarAberto = useCallback(
    (v: boolean) => {
      if (open === undefined) setAbertoInterno(v)
      onOpenChange?.(v)
    },
    [open, onOpenChange],
  )

  useEffect(() => {
    if (aberto) itens.current[ativo]?.focus()
  }, [aberto, ativo])

  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) mudarAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [aberto, mudarAberto])

  const abrir = () => {
    if (disabled) return
    setAtivo(Math.max(indiceSel, 0))
    const r = botao.current?.getBoundingClientRect()
    if (r) setAncoraFim(align === 'start' && r.left + Math.max(r.width, width ?? 220) > window.innerWidth - 8)
    if (r) setParaCima(window.innerHeight - r.bottom < Math.min(ALTURA_MAX, options.length * 44 + 16) + 12 && r.top > window.innerHeight - r.bottom)
    mudarAberto(true)
  }

  const escolher = (opcao: string, i: number) => {
    if (value === undefined) setValorInterno(opcao)
    onSelect?.(opcao, i)
    mudarAberto(false)
    botao.current?.focus()
  }

  const tecladoGatilho = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!aberto) abrir()
    }
  }

  const tecladoLista = (e: KeyboardEvent) => {
    const n = options.length
    if (e.key === 'ArrowDown') setAtivo((ativo + 1) % n)
    else if (e.key === 'ArrowUp') setAtivo((ativo - 1 + n) % n)
    else if (e.key === 'Home') setAtivo(0)
    else if (e.key === 'End') setAtivo(n - 1)
    else if (e.key === 'Escape') {
      mudarAberto(false)
      botao.current?.focus()
    } else if (e.key === 'Tab') {
      mudarAberto(false)
      return
    } else if (e.key === 'Enter' || e.key === ' ') escolher(options[ativo], ativo)
    else return
    e.preventDefault()
  }

  const estilo = (width ? { '--goo-w': `${width}px` } : undefined) as CSSProperties | undefined
  const deslocamento = paraCima ? 8 : -8

  return (
    <div
      ref={raiz}
      className={cn(styles.raiz, aberto && styles.aberta, claro && styles.claro, bloco && styles.bloco, width && styles.comLargura, className)}
      style={estilo}
      data-align={ancoraFim ? 'end' : align}
    >
      <button
        ref={botao}
        id={id}
        type="button"
        className={cn(styles.gatilho, !trigger && styles.pilula, triggerClassName)}
        style={triggerStyle}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={aberto ? idLista : undefined}
        aria-label={triggerLabel ?? (trigger ? 'Alternar menu' : undefined)}
        aria-describedby={descritoPor}
        aria-invalid={invalido || undefined}
        onClick={() => (aberto ? mudarAberto(false) : abrir())}
        onKeyDown={tecladoGatilho}
      >
        {trigger ?? (
          <>
            <span className={styles.texto}>{selecionado}</span>
            <Icone nome="chevron-baixo" tamanho={18} className={cn(styles.seta, aberto && styles.setaAberta)} />
          </>
        )}
      </button>

      <AnimatePresence>
        {aberto && (
          <motion.div
            id={idLista}
            role="listbox"
            aria-label={triggerLabel ?? 'Opções'}
            className={cn(styles.painel, paraCima && styles.cima)}
            style={{ maxBlockSize: ALTURA_MAX }}
            initial={{ opacity: 0, y: deslocamento, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: deslocamento, scale: 0.97 }}
            transition={reduzir ? { duration: 0 } : MOLA}
            onKeyDown={tecladoLista}
          >
            {options.map((o, i) => (
              <div
                key={`${o}-${i}`}
                ref={(el) => {
                  itens.current[i] = el
                }}
                role="option"
                aria-selected={i === indiceSel}
                tabIndex={i === ativo ? 0 : -1}
                className={cn(
                  styles.opcao,
                  i === ativo && styles.ativa,
                  i === indiceSel && styles.selecionada,
                  typeof optionClassName === 'function' ? optionClassName(o, i) : optionClassName,
                )}
                onClick={() => escolher(o, i)}
                onMouseEnter={() => setAtivo(i)}
              >
                <span className={styles.texto}>{o}</span>
                {i === indiceSel && <Icone nome="check" tamanho={16} />}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
