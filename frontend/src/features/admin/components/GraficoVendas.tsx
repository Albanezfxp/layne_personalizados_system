import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { formatarPreco } from '../../../utils/formatarPreco'
import type { SerieVendas } from '../tipos'
import styles from './GraficoVendas.module.css'

/* Área de desenho em unidades do viewBox (o SVG estica na largura). */
const LARGURA = 800
const ALTURA = 220
const TOPO = 20
const BASE = 200
/** Largura máxima da dica, para decidir de que lado do ponto ela cabe. */
const LARGURA_DICA = 200
const AFASTAMENTO_DICA = 14

const fmtEixo = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

function topoArredondado(maxCentavos: number) {
  const reais = maxCentavos / 100
  return Math.max(100, Math.ceil(reais / 100) * 100) * 100
}

function textoPedidos(n: number) {
  return `${n} ${n === 1 ? 'pedido' : 'pedidos'}`
}

export function GraficoVendas({ serie }: { serie: SerieVendas }) {
  const { pontos, ultimoParcial } = serie
  const n = pontos.length

  const geometria = useMemo(() => {
    const max = topoArredondado(Math.max(...pontos.map((p) => p.valorCentavos)))
    const x = (i: number) => (n > 1 ? (i * LARGURA) / (n - 1) : LARGURA / 2)
    const y = (v: number) => BASE - (v / max) * (BASE - TOPO)
    const coords = pontos.map((p, i) => [x(i), y(p.valorCentavos)] as const)
    const ultimoCheio = ultimoParcial && n > 1 ? n - 2 : n - 1
    const cheios = coords.slice(0, ultimoCheio + 1)
    const linha = cheios.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ')
    const area =
      cheios.length > 0
        ? `M${cheios[0][0]},${BASE} ` +
          cheios.map(([px, py]) => `L${px.toFixed(1)},${py.toFixed(1)}`).join(' ') +
          ` L${cheios[cheios.length - 1][0].toFixed(1)},${BASE} Z`
        : ''
    const pico = pontos.reduce((melhor, p, i) => (p.valorCentavos > pontos[melhor].valorCentavos ? i : melhor), 0)
    return { max, coords, linha, area, ultimoCheio, pico }
  }, [pontos, n, ultimoParcial])

  const [ativo, setAtivo] = useState<number | null>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const [larguraArea, setLarguraArea] = useState(0)

  useEffect(() => {
    const area = areaRef.current
    if (!area) return
    const observador = new ResizeObserver(([entrada]) => setLarguraArea(entrada.contentRect.width))
    observador.observe(area)
    return () => observador.disconnect()
  }, [])
  const indice = Math.min(ativo ?? geometria.pico, n - 1)
  const ponto = pontos[indice]
  const [cx, cy] = geometria.coords[indice]
  const pctX = (cx / LARGURA) * 100
  const pctY = (cy / ALTURA) * 100
  const parcialAtivo = ultimoParcial && indice === n - 1

  // Dica ao lado do ponto (como na V1); se não couber de nenhum lado (celular),
  // ela desliza dentro do gráfico e vai para a metade oposta à do ponto.
  const espacoDireita = (1 - pctX / 100) * larguraArea - AFASTAMENTO_DICA
  const espacoEsquerda = (pctX / 100) * larguraArea - AFASTAMENTO_DICA
  const ladoDica =
    !larguraArea || espacoDireita >= LARGURA_DICA
      ? 'direita'
      : espacoEsquerda >= LARGURA_DICA
        ? 'esquerda'
        : pctY < 50
          ? 'compacta-baixo'
          : 'compacta-cima'

  function moverPonteiro(evento: PointerEvent<HTMLDivElement>) {
    const caixa = evento.currentTarget.getBoundingClientRect()
    const fracao = (evento.clientX - caixa.left) / caixa.width
    setAtivo(Math.max(0, Math.min(n - 1, Math.round(fracao * (n - 1)))))
  }

  function teclar(evento: KeyboardEvent<HTMLDivElement>) {
    const passos: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }
    if (evento.key in passos) {
      evento.preventDefault()
      setAtivo(Math.max(0, Math.min(n - 1, indice + passos[evento.key])))
    } else if (evento.key === 'Home' || evento.key === 'End') {
      evento.preventDefault()
      setAtivo(evento.key === 'Home' ? 0 : n - 1)
    }
  }

  const valorTexto = `${ponto.rotuloDica}${parcialAtivo ? ' (parcial)' : ''}: ${formatarPreco(ponto.valorCentavos)}, ${textoPedidos(ponto.pedidos)}`

  return (
    <article className={styles.card}>
      <div className={styles.topo}>
        <div className={styles.titulos}>
          <h2 className={styles.titulo}>{serie.titulo}</h2>
          <p className={styles.descricao}>{serie.descricao}</p>
        </div>
        {ultimoParcial && (
          <span className={styles.legendaParcial}>
            <span className={styles.traco} aria-hidden="true" />
            {serie.rotuloParcial}
          </span>
        )}
      </div>

      <div className={styles.corpo}>
        <div className={styles.eixoY} aria-hidden="true">
          <span>{fmtEixo.format(geometria.max / 100)}</span>
          <span>{fmtEixo.format(geometria.max / 200)}</span>
          <span>{fmtEixo.format(0)}</span>
        </div>

        <div className={styles.plot}>
          <div
            ref={areaRef}
            className={styles.area}
            role="slider"
            tabIndex={0}
            aria-label={`${serie.titulo}: use as setas para ver cada ponto`}
            aria-valuemin={0}
            aria-valuemax={n - 1}
            aria-valuenow={indice}
            aria-valuetext={valorTexto}
            onPointerMove={moverPonteiro}
            onPointerDown={moverPonteiro}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setAtivo(null)}
            onKeyDown={teclar}
          >
            <svg
              className={styles.svg}
              width="100%"
              height={ALTURA}
              viewBox={`0 0 ${LARGURA} ${ALTURA}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <line className={styles.grade} x1="0" y1={TOPO} x2={LARGURA} y2={TOPO} />
              <line className={styles.grade} x1="0" y1={(TOPO + BASE) / 2} x2={LARGURA} y2={(TOPO + BASE) / 2} />
              <line className={styles.base} x1="0" y1={BASE} x2={LARGURA} y2={BASE} />
              <path className={styles.preenchimento} d={geometria.area} />
              <polyline className={styles.linha} points={geometria.linha} />
              {ultimoParcial && n > 1 && (
                <line
                  className={styles.linhaParcial}
                  x1={geometria.coords[n - 2][0]}
                  y1={geometria.coords[n - 2][1]}
                  x2={geometria.coords[n - 1][0]}
                  y2={geometria.coords[n - 1][1]}
                />
              )}
              <line className={styles.mira} x1={cx} y1={cy} x2={cx} y2={BASE} />
            </svg>

            <span className={styles.marcador} style={{ left: `${pctX}%`, top: `${pctY}%` }} aria-hidden="true" />
            <div
              className={styles.dica}
              data-lado={ladoDica}
              style={{ left: `${pctX}%`, ['--pct' as string]: pctX }}
              aria-hidden="true"
            >
              <span className={styles.dicaQuando}>
                {ponto.rotuloDica}
                {parcialAtivo && ' · parcial'}
              </span>
              <span className={styles.dicaValor}>
                {formatarPreco(ponto.valorCentavos)} · {textoPedidos(ponto.pedidos)}
              </span>
            </div>
          </div>

          <div className={styles.eixoX} aria-hidden="true">
            {pontos.map((p, i) =>
              p.rotuloEixo ? (
                <span
                  key={i}
                  className={i === 0 ? styles.eixoXInicio : i === n - 1 ? styles.eixoXFim : undefined}
                  style={{ left: `${(geometria.coords[i][0] / LARGURA) * 100}%` }}
                >
                  {p.rotuloEixo}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>

      <div className="sr-only">
        <table>
        <caption>{serie.descricao}</caption>
        <thead>
          <tr>
            <th scope="col">Quando</th>
            <th scope="col">Faturamento</th>
            <th scope="col">Pedidos</th>
          </tr>
        </thead>
        <tbody>
          {pontos.map((p, i) => (
            <tr key={i}>
              <th scope="row">
                {p.rotuloDica}
                {ultimoParcial && i === n - 1 ? ' (parcial)' : ''}
              </th>
              <td>{formatarPreco(p.valorCentavos)}</td>
              <td>{p.pedidos}</td>
            </tr>
          ))}
        </tbody>
        </table>
      </div>
    </article>
  )
}
