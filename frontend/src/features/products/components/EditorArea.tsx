import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { cx } from '../../../utils/texto'
import {
  ROTULO_LADO,
  descreverElemento,
  larguraLado,
  tamanhoElemento,
  type ElementoArte,
  type Faixa,
  type Fundo,
  type Lado,
} from '../personalizacao'
import { ElementoSvg } from './ElementoSvg'
import styles from './EditorArea.module.css'

const ALTURA_MAX = 240

/** Distância (em fração da área) em que o elemento "gruda" no centro ao arrastar. */
const ATRACAO_CENTRO = 0.025

const SETAS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

function pct(valor: number) {
  return Math.round(valor * 100)
}

function gruda(valor: number) {
  return Math.abs(valor - 0.5) < ATRACAO_CENTRO ? 0.5 : valor
}

interface EditorAreaProps {
  faixa: Faixa
  lado: Lado
  /** Elementos deste lado. */
  elementos: ElementoArte[]
  selecionadoId: string | null
  corFundo: string
  /** Fundo da estampa, se houver. */
  fundo: Fundo | null
  onSelecionar: (id: string) => void
  onMover: (id: string, x: number, y: number) => void
}

/**
 * A área de impressão de um lado, plana e ampliada: arraste os elementos para posicionar.
 * Mostra os eixos do centro (com ímã) e as linhas X e Y do elemento escolhido.
 */
export function EditorArea({ faixa, lado, elementos, selecionadoId, corFundo, fundo, onSelecionar, onMover }: EditorAreaProps) {
  const areaRef = useRef<HTMLDivElement>(null)
  const arraste = useRef<{ id: string; inicioX: number; inicioY: number; x: number; y: number } | null>(null)
  const [arrastando, setArrastando] = useState(false)

  const largura = larguraLado(faixa, lado)
  const altura = faixa.area.h
  const ativo = elementos.find((el) => el.id === selecionadoId) ?? null
  const centradoX = ativo !== null && Math.abs(ativo.x - 0.5) < 0.004
  const centradoY = ativo !== null && Math.abs(ativo.y - 0.5) < 0.004

  function iniciar(evento: PointerEvent<HTMLButtonElement>, el: ElementoArte) {
    evento.currentTarget.setPointerCapture(evento.pointerId)
    arraste.current = { id: el.id, inicioX: evento.clientX, inicioY: evento.clientY, x: el.x, y: el.y }
    onSelecionar(el.id)
    setArrastando(true)
  }

  function mover(evento: PointerEvent<HTMLButtonElement>) {
    const atual = arraste.current
    const caixa = areaRef.current?.getBoundingClientRect()
    if (!atual || !caixa) return
    onMover(
      atual.id,
      gruda(atual.x + (evento.clientX - atual.inicioX) / caixa.width),
      gruda(atual.y + (evento.clientY - atual.inicioY) / caixa.height),
    )
  }

  function soltar() {
    arraste.current = null
    setArrastando(false)
  }

  function teclado(evento: KeyboardEvent<HTMLButtonElement>, el: ElementoArte) {
    const seta = SETAS[evento.key]
    if (!seta) return
    evento.preventDefault()
    const passo = evento.shiftKey ? 0.1 : 0.01
    onMover(el.id, el.x + seta[0] * passo, el.y + seta[1] * passo)
  }

  return (
    <div className={styles.editor}>
      <div
        ref={areaRef}
        className={cx(styles.area, arrastando && styles.arrastando)}
        style={
          {
            aspectRatio: `${largura} / ${altura}`,
            // Limita a altura (lados estreitos) sem distorcer a proporção da área.
            width: `min(100%, ${Math.round((ALTURA_MAX * largura) / altura)}px)`,
            '--fundo-area': corFundo,
          } as CSSProperties
        }
      >
        <svg className={styles.svg} viewBox={`0 0 ${largura} ${altura}`} aria-hidden="true" focusable="false">
          {fundo?.tipo === 'cor' && <rect width={largura} height={altura} fill={fundo.cor} />}
          {fundo?.tipo === 'imagem' && (
            <image href={fundo.imagem.url} width={largura} height={altura} preserveAspectRatio="xMidYMid slice" />
          )}
          {elementos.map((el) => (
            <ElementoSvg key={el.id} elemento={el} cx={el.x * largura} cy={el.y * altura} alturaArea={altura} />
          ))}
        </svg>

        {/* Eixos do centro */}
        <span className={cx(styles.eixo, styles.eixoV, centradoX && styles.eixoAtivo)} aria-hidden="true" />
        <span className={cx(styles.eixo, styles.eixoH, centradoY && styles.eixoAtivo)} aria-hidden="true" />

        {/* Linhas X e Y do elemento escolhido */}
        {ativo && (
          <>
            <span className={styles.linhaX} style={{ left: `${ativo.x * 100}%` }} aria-hidden="true" />
            <span className={styles.linhaY} style={{ top: `${ativo.y * 100}%` }} aria-hidden="true" />
          </>
        )}

        {elementos.map((el) => {
          const { w, h } = tamanhoElemento(el, altura)
          return (
            <button
              key={el.id}
              type="button"
              className={cx(styles.alca, el.id === selecionadoId && styles.alcaAtiva)}
              style={{
                left: `${el.x * 100}%`,
                top: `${el.y * 100}%`,
                width: `${(w / largura) * 100}%`,
                height: `${(h / altura) * 100}%`,
                transform: `translate(-50%, -50%) rotate(${el.rotacao}deg)`,
              }}
              aria-label={`Mover ${descreverElemento(el)} no lado ${ROTULO_LADO[lado].toLowerCase()}`}
              aria-describedby="dica-editor-area"
              onPointerDown={(e) => iniciar(e, el)}
              onPointerMove={mover}
              onPointerUp={soltar}
              onPointerCancel={soltar}
              onKeyDown={(e) => teclado(e, el)}
              onFocus={() => onSelecionar(el.id)}
            />
          )
        })}
      </div>

      <div className={styles.coordenadas} aria-live="off">
        <span className={cx(styles.coordenada, centradoX && styles.coordenadaCentro)}>
          <span className={styles.eixoNome}>X</span>
          {ativo ? `${pct(ativo.x)}%` : '—'}
        </span>
        <span className={cx(styles.coordenada, centradoY && styles.coordenadaCentro)}>
          <span className={styles.eixoNome}>Y</span>
          {ativo ? `${pct(ativo.y)}%` : '—'}
        </span>
      </div>

      <p id="dica-editor-area" className={styles.dica}>
        Arraste para posicionar: ele gruda nos eixos do centro. No teclado, use as setas (com Shift, anda mais).
      </p>
    </div>
  )
}
