import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CalendarDays, ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Calendar, type DateRange } from '../../../components/ui/Calendar'
import { ehPeriodoFixo, faixaDeDatas, isoParaData, rotuloDaFaixa } from '../filtroPeriodo'
import type { FiltroPeriodo, Periodo } from '../tipos'
import styles from './SeletorPeriodo.module.css'

/** Maior período livre que o backend aceita (`MAX_DIAS_FAIXA`). */
const MAX_DIAS = 366
const DIA_MS = 24 * 60 * 60 * 1000

const fmtDiaMes = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })
const semPonto = (texto: string) => texto.replace(/\./g, '').replace(/ de /g, ' ')

interface SeletorPeriodoProps {
  valor: FiltroPeriodo
  onMudar: (filtro: FiltroPeriodo) => void
  /** Nome do mês atual, que dá nome ao atalho "mês" ("Novembro"). */
  rotuloMes: string
}

/**
 * Filtro de período da Visão geral: um botão que abre o calendário. Nele se escolhe um dia
 * (um clique + Aplicar) ou um período (início e fim), ou um dos atalhos de sempre.
 */
export function SeletorPeriodo({ valor, onMudar, rotuloMes }: SeletorPeriodoProps) {
  const [aberto, setAberto] = useState(false)
  const [rascunho, setRascunho] = useState<DateRange>({ from: null, to: null })
  const raiz = useRef<HTMLDivElement>(null)
  const gatilho = useRef<HTMLButtonElement>(null)
  const idPainel = useId()
  const reduzir = useReducedMotion()
  const [hoje] = useState(() => new Date())

  const atalhos: Array<[Periodo, string]> = [
    ['hoje', 'Hoje'],
    ['7d', '7 dias'],
    ['mes', rotuloMes],
  ]
  const rotulo = ehPeriodoFixo(valor)
    ? atalhos.find(([id]) => id === valor)![1]
    : rotuloDaFaixa(valor, hoje)

  function abrir() {
    // Começa no que já está escolhido; um atalho não marca dias no calendário.
    setRascunho(
      ehPeriodoFixo(valor) ? { from: null, to: null } : { from: isoParaData(valor.de), to: isoParaData(valor.ate) },
    )
    setAberto(true)
  }

  function fechar(devolverFoco = true) {
    setAberto(false)
    if (devolverFoco) gatilho.current?.focus()
  }

  useEffect(() => {
    if (!aberto) return
    const aoApertar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAberto(false)
        gatilho.current?.focus()
      }
    }
    const aoClicarFora = (e: PointerEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('keydown', aoApertar)
    document.addEventListener('pointerdown', aoClicarFora)
    return () => {
      document.removeEventListener('keydown', aoApertar)
      document.removeEventListener('pointerdown', aoClicarFora)
    }
  }, [aberto])

  function escolherAtalho(periodo: Periodo) {
    onMudar(periodo)
    fechar()
  }

  function aplicar() {
    if (!rascunho.from) return
    onMudar(faixaDeDatas(rascunho.from, rascunho.to))
    fechar()
  }

  const { from, to } = rascunho
  const dias = from && to ? Math.round((to.getTime() - from.getTime()) / DIA_MS) + 1 : 1
  const dica = !from
    ? 'Escolha um dia, ou o início do período.'
    : !to
      ? `${semPonto(fmtDiaMes.format(from))}. Escolha o fim do período, ou aplique só este dia.`
      : `${semPonto(fmtDiaMes.format(from))} a ${semPonto(fmtDiaMes.format(to))} · ${dias} ${dias === 1 ? 'dia' : 'dias'}`

  return (
    <div className={styles.raiz} ref={raiz}>
      <button
        ref={gatilho}
        type="button"
        className={styles.gatilho}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={aberto ? idPainel : undefined}
        aria-label={`Período: ${rotulo}. Alterar`}
        onClick={() => (aberto ? fechar(false) : abrir())}
      >
        <CalendarDays size={18} aria-hidden="true" />
        <span>{rotulo}</span>
        <ChevronDown size={16} aria-hidden="true" className={aberto ? styles.setaAberta : styles.seta} />
      </button>

      <AnimatePresence>
        {aberto && (
          <motion.div
            id={idPainel}
            role="dialog"
            aria-label="Escolher período"
            className={styles.painel}
            initial={reduzir ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduzir ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: reduzir ? 0 : 0.16, ease: [0.2, 0, 0, 1] }}
          >
            <div className={styles.atalhos} role="group" aria-label="Atalhos">
              {atalhos.map(([id, texto]) => (
                <button
                  key={id}
                  type="button"
                  className={valor === id ? styles.atalhoAtivo : styles.atalho}
                  aria-pressed={valor === id}
                  onClick={() => escolherAtalho(id)}
                >
                  {texto}
                </button>
              ))}
            </div>

            <Calendar
              mode="range"
              value={rascunho}
              onChange={setRascunho}
              defaultMonth={from ?? hoje}
              maxDate={hoje}
              weekStartsOn={0}
              isDateDisabled={(d) =>
                // Escolhendo o fim: não passa do limite de dias do backend.
                !!from && !to && d > from && (d.getTime() - from.getTime()) / DIA_MS >= MAX_DIAS
              }
            />

            <div className={styles.rodape}>
              <p className={styles.dica} aria-live="polite">
                {dica}
              </p>
              <button type="button" className={styles.aplicar} disabled={!from} onClick={aplicar}>
                Aplicar
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
