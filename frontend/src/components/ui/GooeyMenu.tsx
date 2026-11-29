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
 * para cima quando falta espaço. Teclado: setas, Home/End, Enter/Espaço, Esc, Tab e digitar o começo
 * da opção para saltar até ela (sem diferenciar acentos). Respeita reduced-motion.
 */

const MOLA = { type: 'spring', stiffness: 460, damping: 34, mass: 0.7 } as const
const ALTURA_MAX = 320
const ALTURA_MIN = 140
/** Pausa que encerra a palavra digitada para saltar até a opção. */
const PAUSA_BUSCA = 700

const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

const ehCaractere = (e: KeyboardEvent) => e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey

/** Fim do cabeçalho preso no topo (se houver): o painel que abre para cima não passa por baixo dele. */
function topoLivre(gatilho: HTMLElement): number {
  const cabecalho = document.querySelector('header')
  if (!cabecalho || cabecalho.contains(gatilho)) return 0
  if (!['sticky', 'fixed'].includes(getComputedStyle(cabecalho).position)) return 0
  return Math.max(0, cabecalho.getBoundingClientRect().bottom)
}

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
  /** Texto do gatilho enquanto nada está escolhido (não vira opção da lista). */
  placeholder?: string
  /** Nome do campo: o gatilho é anunciado como "rótulo: valor" e a lista leva o rótulo. */
  rotulo?: string
  /** "suave": painel sem borda e gatilho arredondado, sem anel quando aberto. */
  variante?: 'suave'
  'data-campo'?: string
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
  placeholder,
  rotulo,
  variante,
  'data-campo': dataCampo,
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
  const [alturaMax, setAlturaMax] = useState(ALTURA_MAX)
  const [ancoraFim, setAncoraFim] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const itens = useRef<(HTMLDivElement | null)[]>([])
  const painel = useRef<HTMLDivElement>(null)
  const busca = useRef({ texto: '', quando: 0 })
  // Passar o mouse destaca sem rolar a lista; teclado e abertura rolam até a opção.
  const rolar = useRef(true)
  const vazio = indiceSel < 0 && Boolean(placeholder)
  const mostrado = vazio ? placeholder : selecionado

  const mudarAberto = useCallback(
    (v: boolean) => {
      if (open === undefined) setAbertoInterno(v)
      onOpenChange?.(v)
    },
    [open, onOpenChange],
  )

  // Foca a opção ativa rolando só a lista: focus() sozinho arrastaria a página junto.
  useEffect(() => {
    const item = itens.current[ativo]
    const lista = painel.current
    if (!aberto || !item) return
    item.focus({ preventScroll: true })
    if (!lista || !rolar.current) return
    const folga = 6
    const topo = item.offsetTop - folga
    const base = item.offsetTop + item.offsetHeight + folga
    if (topo < lista.scrollTop) lista.scrollTop = topo
    else if (base > lista.scrollTop + lista.clientHeight) lista.scrollTop = base - lista.clientHeight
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
    rolar.current = true
    busca.current = { texto: '', quando: 0 }
    const r = botao.current?.getBoundingClientRect()
    if (r) setAncoraFim(align === 'start' && r.left + Math.max(r.width, width ?? 220) > window.innerWidth - 8)
    if (r && botao.current) {
      const abaixo = window.innerHeight - r.bottom - 16
      const acima = r.top - topoLivre(botao.current) - 16
      const cima = abaixo < Math.min(ALTURA_MAX, options.length * 44 + 16) && acima > abaixo
      setParaCima(cima)
      setAlturaMax(Math.max(ALTURA_MIN, Math.min(ALTURA_MAX, cima ? acima : abaixo)))
    }
    mudarAberto(true)
  }

  const escolher = (opcao: string, i: number) => {
    if (value === undefined) setValorInterno(opcao)
    onSelect?.(opcao, i)
    mudarAberto(false)
    botao.current?.focus({ preventScroll: true })
  }

  /** Junta o que foi digitado e vai à primeira opção que começa assim; repetir a letra percorre as opções. */
  const saltar = (tecla: string, de: number) => {
    const agora = Date.now()
    const anterior = agora - busca.current.quando < PAUSA_BUSCA ? busca.current.texto : ''
    const texto = anterior + semAcento(tecla)
    busca.current = { texto, quando: agora }
    const repetida = [...texto].every((c) => c === texto[0])
    const termo = repetida ? texto[0] : texto
    const inicio = repetida ? de + 1 : Math.max(de, 0)
    for (let k = 0; k < options.length; k++) {
      const i = (inicio + k) % options.length
      if (semAcento(options[i]).startsWith(termo)) {
        rolar.current = true
        setAtivo(i)
        return
      }
    }
  }

  const tecladoGatilho = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!aberto) abrir()
    } else if (!aberto && !disabled && ehCaractere(e) && e.key !== ' ') {
      e.preventDefault()
      abrir()
      saltar(e.key, indiceSel)
    }
  }

  const tecladoLista = (e: KeyboardEvent) => {
    const n = options.length
    // Espaço no meio de uma busca faz parte do nome ("Cabo Branco"); fora dela, escolhe.
    const buscando = busca.current.texto !== '' && Date.now() - busca.current.quando < PAUSA_BUSCA
    if (ehCaractere(e) && (e.key !== ' ' || buscando)) {
      e.preventDefault()
      saltar(e.key, ativo)
      return
    }
    rolar.current = true
    if (e.key === 'ArrowDown') setAtivo((ativo + 1) % n)
    else if (e.key === 'ArrowUp') setAtivo((ativo - 1 + n) % n)
    else if (e.key === 'Home') setAtivo(0)
    else if (e.key === 'End') setAtivo(n - 1)
    else if (e.key === 'Escape') {
      mudarAberto(false)
      botao.current?.focus({ preventScroll: true })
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
      className={cn(styles.raiz, aberto && styles.aberta, claro && styles.claro, bloco && styles.bloco, variante === 'suave' && styles.suave, width && styles.comLargura, className)}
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
        aria-label={triggerLabel ?? (rotulo ? `${rotulo}: ${mostrado}` : trigger ? 'Alternar menu' : undefined)}
        data-campo={dataCampo}
        aria-describedby={descritoPor}
        aria-invalid={invalido || undefined}
        onClick={() => (aberto ? mudarAberto(false) : abrir())}
        onKeyDown={tecladoGatilho}
      >
        {trigger ?? (
          <>
            <span className={cn(styles.texto, vazio && styles.placeholder)}>{mostrado}</span>
            <Icone nome="chevron-baixo" tamanho={18} className={cn(styles.seta, aberto && styles.setaAberta)} />
          </>
        )}
      </button>

      <AnimatePresence>
        {aberto && (
          <motion.div
            ref={painel}
            id={idLista}
            role="listbox"
            aria-label={triggerLabel ?? rotulo ?? 'Opções'}
            className={cn(styles.painel, paraCima && styles.cima)}
            style={{ maxBlockSize: alturaMax }}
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
                // Só o mouse em movimento destaca: lista que abre ou rola sob o ponteiro parado não rouba o teclado.
                onPointerMove={(e) => {
                  if (e.pointerType !== 'mouse' || i === ativo) return
                  rolar.current = false
                  setAtivo(i)
                }}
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
