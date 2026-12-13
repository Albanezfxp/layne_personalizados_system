import clsx from 'clsx'
import { AnimatePresence, motion, useReducedMotion, type Transition, type Variants } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import styles from './Calendar.module.css'

/*
 * Calendário de um dia ou de um período (EasyUI "calendar"), sem dependências de datas:
 * a pílula do dia escolhido desliza entre as datas, a faixa do período acompanha o ponteiro
 * e o mês troca deslizando para o lado em que se navega. Teclado: setas, Home/End e PageUp/PageDown.
 */

function useControllableState<T>(
  value: T | undefined,
  defaultValue: T,
  onChange?: (value: T) => void,
): [T, (next: T) => void] {
  const [interno, setInterno] = useState<T>(defaultValue)
  const controlado = value !== undefined
  const atual = controlado ? (value as T) : interno

  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  const definir = useCallback(
    (proximo: T) => {
      if (!controlado) setInterno(proximo)
      onChangeRef.current?.(proximo)
    },
    [controlado],
  )

  return [atual, definir]
}

const MOLA = { type: 'spring', stiffness: 460, damping: 38, mass: 0.7 } as const
const SEM_MOVIMENTO: Transition = { duration: 0 }

const deslizar: Variants = {
  enter: (d: number) => ({ x: d * 24, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (d: number) => ({ x: d * -24, opacity: 0 }),
}
const parado: Variants = {
  enter: { opacity: 0 },
  center: { opacity: 1 },
  exit: { opacity: 0 },
}

export interface DateRange {
  from: Date | null
  to: Date | null
}

interface CalendarBase {
  defaultMonth?: Date
  minDate?: Date
  maxDate?: Date
  isDateDisabled?: (date: Date) => boolean
  weekStartsOn?: 0 | 1
  locale?: string
  className?: string
}
export type CalendarOptions = Omit<CalendarBase, 'className'>

export interface CalendarSingleProps extends CalendarBase {
  mode?: 'single'
  value?: Date | null
  defaultValue?: Date | null
  onChange?: (date: Date | null) => void
}
export interface CalendarRangeProps extends CalendarBase {
  mode: 'range'
  value?: DateRange
  defaultValue?: DateRange
  onChange?: (range: DateRange) => void
}
export type CalendarProps = CalendarSingleProps | CalendarRangeProps

/* Datas, sem dependências */
const inicioDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const somarDias = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const somarMeses = (d: Date, n: number) => {
  const primeiro = new Date(d.getFullYear(), d.getMonth() + n, 1)
  const ultimo = new Date(primeiro.getFullYear(), primeiro.getMonth() + 1, 0).getDate()
  return new Date(primeiro.getFullYear(), primeiro.getMonth(), Math.min(d.getDate(), ultimo))
}
const mesmoDia = (a?: Date | null, b?: Date | null) =>
  !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const mesmoMes = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()
const chaveDoDia = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`

const VAZIO: DateRange = { from: null, to: null }
const paraFaixa = (v: Date | null | DateRange | undefined): DateRange | undefined =>
  v === undefined ? undefined : v === null ? VAZIO : v instanceof Date ? { from: v, to: null } : v

export function Calendar(props: CalendarProps) {
  const { defaultMonth, minDate, maxDate, isDateDisabled, weekStartsOn = 0, locale = 'pt-BR', className } = props
  const ehFaixa = props.mode === 'range'
  const uid = useId()
  const reduzir = useReducedMotion()
  const transicao = reduzir ? SEM_MOVIMENTO : MOLA

  const [selecionado, setSelecionado] = useControllableState<DateRange>(
    paraFaixa(props.value),
    paraFaixa(props.defaultValue) ?? VAZIO,
    (proximo) => {
      if (props.mode === 'range') props.onChange?.(proximo)
      else props.onChange?.(proximo.from)
    },
  )
  const { from, to } = selecionado

  const [hoje] = useState(() => inicioDoDia(new Date()))
  const [mes, setMes] = useState(() => {
    const base = defaultMonth ?? from ?? hoje
    return new Date(base.getFullYear(), base.getMonth(), 1)
  })
  const [sentido, setSentido] = useState(1)
  const [foco, setFoco] = useState<Date>(from ?? hoje)
  const [passando, setPassando] = useState<Date | null>(null)
  const gradeRef = useRef<HTMLDivElement>(null)
  const focarNaTroca = useRef(false)

  const min = minDate ? inicioDoDia(minDate) : null
  const max = maxDate ? inicioDoDia(maxDate) : null
  const desabilitado = (d: Date) => (!!min && d < min) || (!!max && d > max) || !!isDateDisabled?.(d)

  const ano = mes.getFullYear()
  const m = mes.getMonth()
  const podeVoltar = !min || new Date(ano, m, 0) >= min
  const podeAvancar = !max || new Date(ano, m + 1, 1) <= max

  const irPara = (alvo: Date, direcao?: number) => {
    setSentido(direcao ?? (alvo > mes ? 1 : -1))
    setMes(new Date(alvo.getFullYear(), alvo.getMonth(), 1))
  }

  const fmtMes = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }), [locale])
  const fmtDia = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'full' }), [locale])
  const diasDaSemana = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'narrow' })
    // 1 ago 2021 é domingo
    return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2021, 7, 1 + ((weekStartsOn + i) % 7))))
  }, [locale, weekStartsOn])

  const diasNoMes = new Date(ano, m + 1, 0).getDate()
  const deslocamento = (new Date(ano, m, 1).getDay() - weekStartsOn + 7) % 7
  const celulas = Array.from({ length: 42 }, (_, i) => {
    const n = i - deslocamento + 1
    return n < 1 || n > diasNoMes ? null : new Date(ano, m, n)
  })
  const diaDoTab = mesmoMes(foco, mes) ? foco : new Date(ano, m, 1)

  const escolher = (d: Date) => {
    if (desabilitado(d)) return
    setFoco(d)
    if (!ehFaixa) setSelecionado({ from: d, to: null })
    else if (!from || to || d < from) setSelecionado({ from: d, to: null })
    else setSelecionado({ from, to: d })
  }

  // Faixa em prévia: do início até o dia sobre o qual o ponteiro está.
  const fimDaFaixa = ehFaixa && from ? (to ?? (passando && passando > from ? passando : null)) : null

  const aoTeclar = (e: KeyboardEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-date]')
    if (!el) return
    const [a, mm, dd] = el.dataset.date!.split('-').map(Number)
    const atual = new Date(a, mm - 1, dd)
    const coluna = (atual.getDay() - weekStartsOn + 7) % 7
    let proximo: Date | null = null
    if (e.key === 'ArrowLeft') proximo = somarDias(atual, -1)
    else if (e.key === 'ArrowRight') proximo = somarDias(atual, 1)
    else if (e.key === 'ArrowUp') proximo = somarDias(atual, -7)
    else if (e.key === 'ArrowDown') proximo = somarDias(atual, 7)
    else if (e.key === 'Home') proximo = somarDias(atual, -coluna)
    else if (e.key === 'End') proximo = somarDias(atual, 6 - coluna)
    else if (e.key === 'PageUp') proximo = somarMeses(atual, e.shiftKey ? -12 : -1)
    else if (e.key === 'PageDown') proximo = somarMeses(atual, e.shiftKey ? 12 : 1)
    if (!proximo) return
    e.preventDefault()
    if (min && proximo < min) proximo = min
    if (max && proximo > max) proximo = max
    focarNaTroca.current = true
    setFoco(proximo)
    if (!mesmoMes(proximo, mes)) irPara(proximo)
  }

  useEffect(() => {
    if (!focarNaTroca.current) return
    focarNaTroca.current = false
    gradeRef.current?.querySelector<HTMLElement>(`[data-date="${chaveDoDia(foco)}"]`)?.focus()
  }, [foco, mes])

  const variantes = reduzir ? parado : deslizar

  return (
    <div className={clsx(styles.calendario, className)}>
      <div className={styles.cabecalho}>
        <BotaoNav rotulo="Mês anterior" desabilitado={!podeVoltar} aoClicar={() => irPara(somarMeses(mes, -1), -1)}>
          <ChevronLeft size={16} aria-hidden="true" />
        </BotaoNav>
        <div className={styles.titulo}>
          <AnimatePresence initial={false} custom={sentido}>
            <motion.span
              key={ano * 12 + m}
              custom={sentido}
              variants={variantes}
              initial="enter"
              animate="center"
              exit="exit"
              transition={transicao}
              aria-live="polite"
              className={styles.tituloMes}
            >
              {fmtMes.format(mes)}
            </motion.span>
          </AnimatePresence>
        </div>
        <BotaoNav rotulo="Próximo mês" desabilitado={!podeAvancar} aoClicar={() => irPara(somarMeses(mes, 1), 1)}>
          <ChevronRight size={16} aria-hidden="true" />
        </BotaoNav>
      </div>

      <div className={styles.semana} aria-hidden="true">
        {diasDaSemana.map((w, i) => (
          <div key={i} className={styles.diaSemana}>
            {w}
          </div>
        ))}
      </div>

      <div className={styles.janela}>
        <div
          ref={gradeRef}
          role="grid"
          aria-label={fmtMes.format(mes)}
          onKeyDown={aoTeclar}
          onMouseLeave={() => setPassando(null)}
          className={styles.grade}
        >
          <AnimatePresence initial={false} custom={sentido}>
            <motion.div
              key={ano * 12 + m}
              custom={sentido}
              variants={variantes}
              initial="enter"
              animate="center"
              exit="exit"
              transition={transicao}
              className={styles.mes}
            >
              {Array.from({ length: 6 }, (_, linha) => (
                <div key={linha} role="row" className={styles.linha}>
                  {celulas.slice(linha * 7, linha * 7 + 7).map((d, col) => {
                    if (!d) return <div key={col} role="gridcell" className={styles.vazia} />

                    const ehInicio = mesmoDia(d, from)
                    const ehFim = !ehInicio && ehFaixa && mesmoDia(d, to)
                    const marcado = ehInicio || ehFim
                    const naFaixa =
                      ehFaixa && !!from && !!fimDaFaixa && !mesmoDia(from, fimDaFaixa) && d >= from && d <= fimDaFaixa
                    const fora = desabilitado(d)
                    const ehHoje = mesmoDia(d, hoje)

                    return (
                      <div
                        key={col}
                        role="gridcell"
                        aria-selected={marcado || naFaixa}
                        className={clsx(
                          styles.celula,
                          naFaixa && styles.naFaixa,
                          naFaixa && (mesmoDia(d, from) || col === 0 || d.getDate() === 1) && styles.pontaEsquerda,
                          naFaixa &&
                            (mesmoDia(d, fimDaFaixa) || col === 6 || d.getDate() === diasNoMes) &&
                            styles.pontaDireita,
                        )}
                      >
                        <button
                          type="button"
                          data-date={chaveDoDia(d)}
                          tabIndex={mesmoDia(d, diaDoTab) ? 0 : -1}
                          aria-label={fmtDia.format(d)}
                          aria-disabled={fora || undefined}
                          aria-current={ehHoje ? 'date' : undefined}
                          onClick={() => escolher(d)}
                          onMouseEnter={() => setPassando(d)}
                          className={clsx(
                            styles.dia,
                            marcado && styles.marcado,
                            naFaixa && styles.diaNaFaixa,
                            fora && styles.fora,
                          )}
                        >
                          {marcado && (
                            <motion.span
                              layoutId={ehFaixa ? `${uid}-${ehInicio ? 'inicio' : 'fim'}` : `${uid}-dia`}
                              transition={transicao}
                              className={styles.pilula}
                            />
                          )}
                          <span className={styles.numero}>{d.getDate()}</span>
                          {ehHoje && !marcado && <span className={styles.hoje} />}
                        </button>
                      </div>
                    )
                  })}
                </div>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

function BotaoNav({
  rotulo,
  desabilitado,
  aoClicar,
  children,
}: {
  rotulo: string
  desabilitado?: boolean
  aoClicar: () => void
  children: ReactNode
}) {
  return (
    <button type="button" aria-label={rotulo} disabled={desabilitado} onClick={aoClicar} className={styles.nav}>
      {children}
    </button>
  )
}
