import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { PASSOS_TOUR } from './passosTour'
import type { LadoBalao } from './passosTour'
import styles from './TourPersonalizacao.module.css'
import { Button } from '@/components/ui/Button'

interface Props {
  aberto: boolean
  onFechar: () => void
  /** Avisa qual passo está na tela (ex.: para montar um exemplo real do editor). */
  aoMudarPasso?: (idPasso: string) => void
}

interface Retangulo {
  top: number
  left: number
  width: number
  height: number
}

type LadoSeta = LadoBalao | 'nenhum'

interface Posicao {
  top: number
  left: number
  seta: LadoSeta
  /** Deslocamento da seta ao longo da borda do balão, em px. */
  setaOffset: number
}

const MARGEM = 16
const FOLGA = 18
/** Respiro entre o elemento e a borda do destaque. */
const PADDING_DESTAQUE = 10

const SELETOR_FOCAVEL =
  'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

function reduzMovimento(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function limitar(valor: number, min: number, max: number): number {
  return Math.min(Math.max(valor, min), Math.max(min, max))
}

function acharAlvo(id: string): HTMLElement | null {
  const el = document.querySelector<HTMLElement>(`[data-tour="${id}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? el : null
}

function medirAlvo(id: string): Retangulo | null {
  const el = acharAlvo(id)
  if (!el) return null
  const r = el.getBoundingClientRect()
  // Recorta na tela: alvos altos ficam só com a parte visível.
  const top = Math.max(r.top - PADDING_DESTAQUE, 4)
  const left = Math.max(r.left - PADDING_DESTAQUE, 4)
  const bottom = Math.min(r.bottom + PADDING_DESTAQUE, window.innerHeight - 4)
  const right = Math.min(r.right + PADDING_DESTAQUE, window.innerWidth - 4)
  return { top, left, width: Math.max(right - left, 0), height: Math.max(bottom - top, 0) }
}

function calcularPosicao(
  alvo: Retangulo | null,
  w: number,
  h: number,
  vw: number,
  vh: number,
  preferido?: LadoBalao,
): Posicao {
  if (!alvo) {
    return {
      top: Math.max((vh - h) / 2, MARGEM),
      left: Math.max((vw - w) / 2, MARGEM),
      seta: 'nenhum',
      setaOffset: 0,
    }
  }
  const direita = alvo.left + alvo.width
  const base = alvo.top + alvo.height
  const espaco: Record<LadoBalao, number> = {
    baixo: vh - base - MARGEM,
    cima: alvo.top - MARGEM,
    direita: vw - direita - MARGEM,
    esquerda: alvo.left - MARGEM,
  }
  const cabe = (lado: LadoBalao) =>
    lado === 'baixo' || lado === 'cima' ? espaco[lado] >= h + FOLGA : espaco[lado] >= w + FOLGA
  const ordem: LadoBalao[] = ['baixo', 'cima', 'direita', 'esquerda']
  const candidatos = preferido ? [preferido, ...ordem.filter((l) => l !== preferido)] : ordem
  const lado = candidatos.find(cabe)

  const cx = alvo.left + alvo.width / 2
  const cy = alvo.top + alvo.height / 2

  if (!lado) {
    // Sem folga em nenhum lado (alvo alto): fica na borda visível, por cima do alvo.
    const embaixo = cy < vh / 2
    return {
      top: embaixo ? vh - h - MARGEM : MARGEM,
      left: limitar((vw - w) / 2, MARGEM, vw - w - MARGEM),
      seta: 'nenhum',
      setaOffset: 0,
    }
  }
  if (lado === 'baixo' || lado === 'cima') {
    const left = limitar(cx - w / 2, MARGEM, vw - w - MARGEM)
    return {
      top: lado === 'baixo' ? base + FOLGA : alvo.top - FOLGA - h,
      left,
      seta: lado,
      setaOffset: limitar(cx - left, 22, w - 22),
    }
  }
  const top = limitar(cy - h / 2, MARGEM, vh - h - MARGEM)
  return {
    top,
    left: lado === 'direita' ? direita + FOLGA : alvo.left - FOLGA - w,
    seta: lado,
    setaOffset: limitar(cy - top, 22, h - 22),
  }
}

function iguais(a: Retangulo | null, b: Retangulo | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height
}

function ConteudoTour({
  onFechar,
  aoMudarPasso,
}: {
  onFechar: () => void
  aoMudarPasso?: (idPasso: string) => void
}) {
  const total = PASSOS_TOUR.length
  const [indice, setIndice] = useState(0)
  const [alvo, setAlvo] = useState<Retangulo | null>(() => medirAlvo(PASSOS_TOUR[0].id))
  const [tela, setTela] = useState({ w: window.innerWidth, h: window.innerHeight })
  const [tamanho, setTamanho] = useState({ w: 0, h: 0 })
  const [animando, setAnimando] = useState(false)

  const aoMudarPassoRef = useRef(aoMudarPasso)
  useEffect(() => {
    aoMudarPassoRef.current = aoMudarPasso
  })

  const balaoRef = useRef<HTMLDivElement>(null)
  const proximoRef = useRef<HTMLButtonElement>(null)
  const passo = PASSOS_TOUR[indice]
  const ultimo = indice === total - 1

  // Salva o foco de origem, trava a rolagem e restaura tudo ao fechar.
  useEffect(() => {
    const origem = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const { overflow, paddingRight } = document.body.style
    const barra = window.innerWidth - document.documentElement.clientWidth
    document.body.style.overflow = 'hidden'
    if (barra > 0) document.body.style.paddingRight = `${barra}px`
    return () => {
      document.body.style.overflow = overflow
      document.body.style.paddingRight = paddingRight
      origem?.focus({ preventScroll: true })
    }
  }, [])

  const medir = useCallback(() => {
    const novo = medirAlvo(PASSOS_TOUR[indice].id)
    setAlvo((atual) => (iguais(atual, novo) ? atual : novo))
    setTela((t) =>
      t.w === window.innerWidth && t.h === window.innerHeight
        ? t
        : { w: window.innerWidth, h: window.innerHeight },
    )
  }, [indice])

  // A cada passo: rola o alvo para a vista e acompanha mudanças de layout.
  useEffect(() => {
    // O passo pode criar o próprio alvo (exemplo do editor): avisa antes de procurá-lo.
    aoMudarPassoRef.current?.(passo.id)
    const el = acharAlvo(passo.id)
    let animacao: number | undefined
    let rolado = false
    const inicio = window.setTimeout(() => setAnimando(true), 0)
    const fim = window.setTimeout(() => setAnimando(false), 500)
    const rolarAte = (alvoEl: HTMLElement) => {
      rolado = true
      const r = alvoEl.getBoundingClientRect()
      const alto = r.height > window.innerHeight * 0.7
      alvoEl.scrollIntoView({
        block: alto ? 'start' : 'center',
        inline: 'nearest',
        behavior: reduzMovimento() ? 'auto' : 'smooth',
      })
    }
    if (el) rolarAte(el)
    const reposicionar = () => {
      if (animacao !== undefined) return
      animacao = window.requestAnimationFrame(() => {
        animacao = undefined
        // Alvo que só apareceu agora (criado pelo passo): rola até ele e passa a observá-lo.
        if (!rolado) {
          const novo = acharAlvo(passo.id)
          if (novo) {
            rolarAte(novo)
            observador.observe(novo)
          }
        }
        medir()
      })
    }
    reposicionar()
    window.addEventListener('resize', reposicionar)
    window.addEventListener('scroll', reposicionar, true)
    window.visualViewport?.addEventListener('resize', reposicionar)
    const observador = new ResizeObserver(reposicionar)
    observador.observe(document.documentElement)
    if (el) observador.observe(el)
    const assentar = [120, 450, 900].map((ms) => window.setTimeout(reposicionar, ms))
    return () => {
      window.removeEventListener('resize', reposicionar)
      window.removeEventListener('scroll', reposicionar, true)
      window.visualViewport?.removeEventListener('resize', reposicionar)
      observador.disconnect()
      if (animacao !== undefined) window.cancelAnimationFrame(animacao)
      assentar.forEach(window.clearTimeout)
      window.clearTimeout(inicio)
      window.clearTimeout(fim)
    }
  }, [passo.id, medir])

  // Mede o balão (o texto muda a cada passo).
  useLayoutEffect(() => {
    const el = balaoRef.current
    if (!el) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    setTamanho((t) => (t.w === w && t.h === h ? t : { w, h }))
  }, [indice, tela.w, alvo])

  // Foco inicial e a cada passo no botão Próximo.
  useEffect(() => {
    proximoRef.current?.focus({ preventScroll: true })
  }, [indice])

  // Mantém o foco preso no balão mesmo se algo tentar tirá-lo.
  useEffect(() => {
    const aoFocar = (e: FocusEvent) => {
      const balao = balaoRef.current
      if (balao && e.target instanceof Node && !balao.contains(e.target)) {
        proximoRef.current?.focus({ preventScroll: true })
      }
    }
    document.addEventListener('focusin', aoFocar)
    return () => document.removeEventListener('focusin', aoFocar)
  }, [])

  const avancar = () => (ultimo ? onFechar() : setIndice((i) => i + 1))
  const voltar = () => setIndice((i) => Math.max(i - 1, 0))

  const aoTeclar = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onFechar()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      avancar()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      voltar()
    } else if (e.key === 'Tab') {
      const itens = Array.from(
        balaoRef.current?.querySelectorAll<HTMLElement>(SELETOR_FOCAVEL) ?? [],
      )
      if (itens.length === 0) return
      const primeiro = itens[0]
      const final = itens[itens.length - 1]
      const ativo = document.activeElement
      if (e.shiftKey && (ativo === primeiro || ativo === balaoRef.current)) {
        e.preventDefault()
        final.focus()
      } else if (!e.shiftKey && ativo === final) {
        e.preventDefault()
        primeiro.focus()
      }
    }
  }

  const pos = calcularPosicao(alvo, tamanho.w, tamanho.h, tela.w, tela.h, passo.posicao)
  const texto = !alvo && passo.textoSemAlvo ? passo.textoSemAlvo : passo.texto
  const medido = tamanho.w > 0

  return (
    <div className={styles.raiz} onKeyDown={aoTeclar}>
      {alvo ? (
        <div
          className={`${styles.destaque} ${animando ? styles.destaqueAnima : ''}`}
          style={{ top: alvo.top, left: alvo.left, width: alvo.width, height: alvo.height }}
          aria-hidden="true"
        />
      ) : (
        <div className={styles.veuTotal} aria-hidden="true" />
      )}

      <div
        ref={balaoRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-titulo"
        aria-describedby="tour-texto"
        tabIndex={-1}
        className={styles.balao}
        data-seta={pos.seta}
        style={{
          top: pos.top,
          left: pos.left,
          opacity: medido ? 1 : 0,
          ['--seta-offset' as string]: `${pos.setaOffset}px`,
        }}
      >
        <div className={styles.rolagem}>
        <div key={indice} className={styles.corpo} aria-live="polite">
          <div className={styles.topo}>
            <span className={styles.contador}>
              {indice + 1} de {total}
            </span>
            <button type="button" className={styles.pular} onClick={onFechar}>
              Pular tour
            </button>
          </div>
          <h2 id="tour-titulo" className={styles.titulo}>
            {passo.titulo}
          </h2>
          <p id="tour-texto" className={styles.texto}>
            {texto}
          </p>
        </div>
        <div className={styles.acoes}>
          {indice > 0 && (
            <Button variante="contorno" tamanho="compacto" onClick={voltar}>
              Voltar
            </Button>
          )}
          <Button
            ref={proximoRef}
            tamanho="compacto"
            onClick={avancar}
          >
            {ultimo ? 'Concluir' : 'Próximo'}
          </Button>
        </div>
        </div>
      </div>
    </div>
  )
}

/** Tour guiado com foco (spotlight) sobre os elementos marcados com `data-tour`. */
export function TourPersonalizacao({ aberto, onFechar, aoMudarPasso }: Props) {
  if (!aberto) return null
  return createPortal(<ConteudoTour onFechar={onFechar} aoMudarPasso={aoMudarPasso} />, document.body)
}
