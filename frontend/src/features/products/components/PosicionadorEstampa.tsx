import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { cx } from '../../../utils/texto'
import { ESCALA_MAX, ESCALA_MIN, caixaEstampa, type ElementoEstampa } from '../layoutEstampa'
import type { PersonalizacaoRapida } from '../usePersonalizacaoRapida'
import { Estampa, type Area } from './ProdutoArte'
import styles from './PosicionadorEstampa.module.css'

/* Mesma proporção da área de impressão da caneca: o que a pessoa vê aqui é o que aparece nos cards. */
const AREA: Area = { x: 0, y: 0, w: 44, h: 52 }

const NOME: Record<ElementoEstampa, string> = { texto: 'Texto', imagem: 'Imagem' }

const SETAS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

interface Arraste {
  elemento: ElementoEstampa
  inicioX: number
  inicioY: number
  x: number
  y: number
}

/** Mini área de impressão: arraste o texto e a imagem; a posição vale para todos os produtos. */
export function PosicionadorEstampa({ previa }: { previa: PersonalizacaoRapida }) {
  const id = useId()
  const areaRef = useRef<HTMLDivElement>(null)
  const arraste = useRef<Arraste | null>(null)
  const [selecionado, setSelecionado] = useState<ElementoEstampa>('texto')
  const [arrastando, setArrastando] = useState(false)

  const elementos: ElementoEstampa[] = []
  if (previa.imagem) elementos.push('imagem')
  if (previa.temTexto) elementos.push('texto')
  if (elementos.length === 0) return null

  const ativo = elementos.includes(selecionado) ? selecionado : elementos[0]
  const escalaAtiva = Math.round(previa.posicaoDe(ativo).escala * 100)

  function iniciar(evento: PointerEvent<HTMLButtonElement>, elemento: ElementoEstampa) {
    evento.currentTarget.setPointerCapture(evento.pointerId)
    const { x, y } = previa.posicaoDe(elemento)
    arraste.current = { elemento, inicioX: evento.clientX, inicioY: evento.clientY, x, y }
    setSelecionado(elemento)
    setArrastando(true)
  }

  function mover(evento: PointerEvent<HTMLButtonElement>) {
    const atual = arraste.current
    const caixa = areaRef.current?.getBoundingClientRect()
    if (!atual || !caixa) return
    previa.ajustar(atual.elemento, {
      x: atual.x + (evento.clientX - atual.inicioX) / caixa.width,
      y: atual.y + (evento.clientY - atual.inicioY) / caixa.height,
    })
  }

  function soltar() {
    arraste.current = null
    setArrastando(false)
  }

  function teclado(evento: KeyboardEvent<HTMLButtonElement>, elemento: ElementoEstampa) {
    const seta = SETAS[evento.key]
    if (!seta) return
    evento.preventDefault()
    const passo = evento.shiftKey ? 0.1 : 0.02
    const { x, y } = previa.posicaoDe(elemento)
    previa.ajustar(elemento, { x: x + seta[0] * passo, y: y + seta[1] * passo })
  }

  return (
    <div className={styles.posicionador}>
      <div className={styles.topo}>
        <span className={styles.rotulo}>Posição e tamanho</span>
        {previa.ajustado && (
          <button type="button" className={styles.centralizar} onClick={previa.centralizar}>
            Centralizar
          </button>
        )}
      </div>

      <div className={styles.palco}>
        <div ref={areaRef} className={cx(styles.area, arrastando && styles.areaArrastando)}>
          <svg className={styles.svg} viewBox={`0 0 ${AREA.w} ${AREA.h}`} aria-hidden="true" focusable="false">
            <Estampa
              area={AREA}
              idRecorte={`${id.replace(/[^a-zA-Z0-9_-]/g, '')}-recorte`}
              texto={previa.texto}
              fantasma={false}
              tinta={previa.tinta.hex}
              fundo="#FFFFFF"
              mostrarArea
              imagem={previa.imagem?.url}
              ajustes={previa.ajustes}
            />
          </svg>
          {elementos.map((elemento) => {
            const caixa = caixaEstampa(elemento, previa.juntos, previa.ajustes[elemento])
            const { x, y } = previa.posicaoDe(elemento)
            return (
              <button
                key={elemento}
                type="button"
                className={cx(styles.alca, ativo === elemento && styles.alcaAtiva)}
                style={{
                  left: `${caixa.x * 100}%`,
                  top: `${caixa.y * 100}%`,
                  width: `${caixa.w * 100}%`,
                  height: `${caixa.h * 100}%`,
                }}
                aria-label={`Mover ${NOME[elemento].toLowerCase()}: ${Math.round(x * 100)}% na horizontal, ${Math.round(y * 100)}% na vertical`}
                aria-describedby={`${id}-dica`}
                onPointerDown={(e) => iniciar(e, elemento)}
                onPointerMove={mover}
                onPointerUp={soltar}
                onPointerCancel={soltar}
                onKeyDown={(e) => teclado(e, elemento)}
                onFocus={() => setSelecionado(elemento)}
              />
            )
          })}
        </div>
      </div>
      <p id={`${id}-dica`} className={styles.dica}>
        Arraste para reposicionar. No teclado, use as setas (com Shift, anda mais).
      </p>

      {elementos.length > 1 && (
        <div className={styles.alternar} role="group" aria-label="Ajustar o tamanho de">
          {elementos.map((elemento) => (
            <button
              key={elemento}
              type="button"
              className={styles.alternarOpcao}
              aria-pressed={ativo === elemento}
              onClick={() => setSelecionado(elemento)}
            >
              {NOME[elemento]}
            </button>
          ))}
        </div>
      )}

      <div className={styles.tamanho}>
        <label htmlFor={`${id}-tamanho`} className={styles.tamanhoRotulo}>
          Tamanho {ativo === 'texto' ? 'do texto' : 'da imagem'}
        </label>
        <span className={styles.tamanhoValor} aria-hidden="true">
          {escalaAtiva}%
        </span>
        <input
          id={`${id}-tamanho`}
          type="range"
          className={styles.faixa}
          min={ESCALA_MIN * 100}
          max={ESCALA_MAX * 100}
          step={5}
          value={escalaAtiva}
          onChange={(e) => previa.ajustar(ativo, { escala: Number(e.target.value) / 100 })}
          aria-valuetext={`${escalaAtiva}%`}
        />
      </div>
    </div>
  )
}
