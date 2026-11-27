import { useRef, useState, type KeyboardEvent, type PointerEvent as EventoPonteiro } from 'react'
import { cx } from '../../../utils/texto'
import {
  descreverElemento,
  larguraLado,
  centroLado,
  paraFaixa,
  tamanhoElemento,
  type ElementoArte,
  type Faixa,
} from '../personalizacao'
import styles from './AlcasProduto.module.css'

export interface Transformacao {
  x?: number
  y?: number
  escala?: number
  rotacao?: number
}

export interface EdicaoNoProduto {
  selecionadoId: string | null
  onSelecionar: (id: string) => void
  onTransformar: (id: string, mudanca: Transformacao) => void
}

interface AlcasProdutoProps extends EdicaoNoProduto {
  faixa: Faixa
  elementos: ElementoArte[]
  /** Rotação do produto, em radianos. */
  angulo: number
}

/** Abaixo disso o elemento está tão de lado que não dá para pegar nele com precisão. */
const FRENTE_MINIMA = 0.35

const SETAS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

interface Ponto {
  x: number
  y: number
}

type Gesto =
  | { tipo: 'mover'; id: string; ponteiro: number; dx: number; dy: number }
  | { tipo: 'alca'; id: string; ponteiro: number; centro: Ponto; distancia: number; graus: number; escala: number; rotacao: number }
  | { tipo: 'pinca'; id: string; ponteiros: Map<number, Ponto>; distancia: number; graus: number; escala: number; rotacao: number }

const distancia = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y)
const graus = (a: Ponto, b: Ponto) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
const normalizar = (g: number) => ((((g + 180) % 360) + 360) % 360) - 180

/**
 * Manipulação direta sobre a prévia do produto: arrastar move, o botão do canto redimensiona e
 * gira, e dois dedos fazem o mesmo (pinça). A tela é a projeção de um cilindro, então a posição
 * horizontal é convertida de volta para a faixa plana da arte.
 */
export function AlcasProduto({ faixa, elementos, angulo, selecionadoId, onSelecionar, onTransformar }: AlcasProdutoProps) {
  const camadaRef = useRef<HTMLDivElement>(null)
  const gesto = useRef<Gesto | null>(null)
  const [emUso, setEmUso] = useState(false)

  /** Onde o centro do elemento aparece, em unidades do desenho do produto. */
  function naTela(el: ElementoArte) {
    const phi = paraFaixa(faixa, el.lado, el.x) / faixa.raio - angulo
    return {
      x: faixa.centroX + faixa.raio * Math.sin(phi),
      y: faixa.area.y + el.y * faixa.area.h,
      frente: Math.cos(phi),
    }
  }

  /** Ponto da tela (pixels) em unidades do desenho do produto. */
  function emUnidades(clientX: number, clientY: number): Ponto {
    const caixa = camadaRef.current!.getBoundingClientRect()
    return {
      x: ((clientX - caixa.left) / caixa.width) * faixa.largura,
      y: ((clientY - caixa.top) / caixa.height) * faixa.altura,
    }
  }

  function moverPara(el: ElementoArte, tela: Ponto) {
    const seno = Math.min(0.98, Math.max(-0.98, (tela.x - faixa.centroX) / faixa.raio))
    const u = (Math.asin(seno) + angulo) * faixa.raio
    const volta = faixa.circunferencia
    // Menor distância na volta, para o elemento não saltar para o outro lado do produto.
    const delta = ((((u - centroLado(faixa, el.lado) + volta / 2) % volta) + volta) % volta) - volta / 2
    onTransformar(el.id, {
      x: 0.5 + delta / larguraLado(faixa, el.lado),
      y: (tela.y - faixa.area.y) / faixa.area.h,
    })
  }

  function iniciar(evento: EventoPonteiro<HTMLElement>, el: ElementoArte, comAlca: boolean) {
    evento.stopPropagation()
    const ponto = { x: evento.clientX, y: evento.clientY }
    const atual = gesto.current

    // Segundo dedo durante o arraste: vira pinça.
    if (atual?.tipo === 'mover' && atual.ponteiro !== evento.pointerId) {
      evento.currentTarget.setPointerCapture(evento.pointerId)
      const primeiro = ultimo.current
      const alvo = elementos.find((e) => e.id === atual.id)
      if (!alvo) return
      gesto.current = {
        tipo: 'pinca',
        id: alvo.id,
        ponteiros: new Map([
          [atual.ponteiro, primeiro],
          [evento.pointerId, ponto],
        ]),
        distancia: Math.max(1, distancia(primeiro, ponto)),
        graus: graus(primeiro, ponto),
        escala: alvo.escala,
        rotacao: alvo.rotacao,
      }
      return
    }

    evento.currentTarget.setPointerCapture(evento.pointerId)
    ultimo.current = ponto
    onSelecionar(el.id)
    setEmUso(true)
    const centroTela = naTela(el)
    if (comAlca) {
      const caixa = camadaRef.current!.getBoundingClientRect()
      const centro = {
        x: caixa.left + (centroTela.x / faixa.largura) * caixa.width,
        y: caixa.top + (centroTela.y / faixa.altura) * caixa.height,
      }
      gesto.current = {
        tipo: 'alca',
        id: el.id,
        ponteiro: evento.pointerId,
        centro,
        distancia: Math.max(1, distancia(centro, ponto)),
        graus: graus(centro, ponto),
        escala: el.escala,
        rotacao: el.rotacao,
      }
    } else {
      const p = emUnidades(evento.clientX, evento.clientY)
      gesto.current = { tipo: 'mover', id: el.id, ponteiro: evento.pointerId, dx: centroTela.x - p.x, dy: centroTela.y - p.y }
    }
  }

  const ultimo = useRef<Ponto>({ x: 0, y: 0 })

  function mover(evento: EventoPonteiro<HTMLElement>) {
    const atual = gesto.current
    if (!atual) return
    evento.stopPropagation()
    const ponto = { x: evento.clientX, y: evento.clientY }
    const el = elementos.find((e) => e.id === atual.id)
    if (!el) return

    if (atual.tipo === 'pinca') {
      if (!atual.ponteiros.has(evento.pointerId)) return
      atual.ponteiros.set(evento.pointerId, ponto)
      const [a, b] = [...atual.ponteiros.values()]
      onTransformar(el.id, {
        escala: (atual.escala * distancia(a, b)) / atual.distancia,
        rotacao: normalizar(atual.rotacao + graus(a, b) - atual.graus),
      })
      return
    }
    if (atual.ponteiro !== evento.pointerId) return
    ultimo.current = ponto
    if (atual.tipo === 'alca') {
      onTransformar(el.id, {
        escala: (atual.escala * distancia(atual.centro, ponto)) / atual.distancia,
        rotacao: normalizar(atual.rotacao + graus(atual.centro, ponto) - atual.graus),
      })
      return
    }
    const p = emUnidades(evento.clientX, evento.clientY)
    moverPara(el, { x: p.x + atual.dx, y: p.y + atual.dy })
  }

  function soltar(evento: EventoPonteiro<HTMLElement>) {
    evento.stopPropagation()
    gesto.current = null
    setEmUso(false)
  }

  function teclado(evento: KeyboardEvent<HTMLButtonElement>, el: ElementoArte) {
    const seta = SETAS[evento.key]
    const passo = evento.shiftKey ? 0.1 : 0.01
    if (seta) onTransformar(el.id, { x: el.x + seta[0] * passo, y: el.y + seta[1] * passo })
    else if (evento.key === '+' || evento.key === '=') onTransformar(el.id, { escala: el.escala * 1.08 })
    else if (evento.key === '-') onTransformar(el.id, { escala: el.escala / 1.08 })
    else if (evento.key === '[') onTransformar(el.id, { rotacao: normalizar(el.rotacao - 5) })
    else if (evento.key === ']') onTransformar(el.id, { rotacao: normalizar(el.rotacao + 5) })
    else return
    evento.preventDefault()
  }

  const eventos = { onPointerMove: mover, onPointerUp: soltar, onPointerCancel: soltar }

  return (
    <div ref={camadaRef} className={styles.camada}>
      {elementos.map((el) => {
        const { x, y, frente } = naTela(el)
        if (frente < FRENTE_MINIMA) return null
        const { w, h } = tamanhoElemento(el, faixa.area.h)
        const ativo = el.id === selecionadoId
        return (
          <div
            key={el.id}
            className={cx(styles.moldura, ativo && styles.ativa, ativo && emUso && styles.emUso)}
            style={{
              left: `${(x / faixa.largura) * 100}%`,
              top: `${(y / faixa.altura) * 100}%`,
              width: `${((w * frente) / faixa.largura) * 100}%`,
              height: `${(h / faixa.altura) * 100}%`,
              transform: `translate(-50%, -50%) rotate(${el.rotacao}deg)`,
            }}
          >
            <button
              type="button"
              className={styles.corpo}
              aria-label={`Mover ${descreverElemento(el)} no produto. Setas movem, mais e menos mudam o tamanho, colchetes giram.`}
              onPointerDown={(e) => iniciar(e, el, false)}
              onKeyDown={(e) => teclado(e, el)}
              onFocus={() => onSelecionar(el.id)}
              {...eventos}
            />
            {ativo && (
              // Só para ponteiro: no teclado, o próprio elemento redimensiona e gira.
              <span className={styles.alca} aria-hidden="true" onPointerDown={(e) => iniciar(e, el, true)} {...eventos}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 4h5v5M20 4l-6 6M9 20H4v-5M4 20l6-6" />
                </svg>
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
