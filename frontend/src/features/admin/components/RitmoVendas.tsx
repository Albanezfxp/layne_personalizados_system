import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatarPreco } from '../../../utils/formatarPreco'
import type { SerieVendas } from '../tipos'
import styles from './RitmoVendas.module.css'

const textoPedidos = (n: number) => `${n} ${n === 1 ? 'pedido' : 'pedidos'}`

/**
 * Barras do faturamento no bloco escuro. Diz o que mede (título), como ler (legenda),
 * a escala (maior valor) e o valor exato da barra apontada; sem apontar, mostra a melhor.
 */
export function RitmoVendas({ serie }: { serie: SerieVendas }) {
  const { pontos, ultimoParcial } = serie
  const [apontado, setApontado] = useState<number | null>(null)

  const unidade = /hora/i.test(serie.titulo) ? 'hora' : /semana/i.test(serie.titulo) ? 'semana' : /mês/i.test(serie.titulo) ? 'mês' : 'dia'
  const melhor = pontos.reduce((m, p, i) => (p.valorCentavos > pontos[m].valorCentavos ? i : m), 0)
  const maior = pontos[melhor]?.valorCentavos ?? 0
  if (!pontos.length) return null

  const indice = Math.min(apontado ?? melhor, pontos.length - 1)
  const ponto = pontos[indice]
  const parcial = ultimoParcial && indice === pontos.length - 1
  const quando = apontado === null && maior > 0 ? `Melhor ${unidade}: ${ponto.rotuloDica}` : ponto.rotuloDica
  const valor = `${formatarPreco(ponto.valorCentavos)} · ${textoPedidos(ponto.pedidos)}${parcial ? ' (até agora)' : ''}`

  function apontar(e: PointerEvent<HTMLDivElement>) {
    const caixa = e.currentTarget.getBoundingClientRect()
    const i = Math.floor(((e.clientX - caixa.left) / caixa.width) * pontos.length)
    setApontado(Math.max(0, Math.min(pontos.length - 1, i)))
  }

  function tecla(e: KeyboardEvent) {
    const passo = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!passo) return
    e.preventDefault()
    setApontado(Math.max(0, Math.min(pontos.length - 1, indice + passo)))
  }

  return (
    <div className={styles.ritmo}>
      <h3 className={styles.titulo}>{serie.titulo.replace('Vendas', 'Faturamento')}</h3>
      <p className={styles.leitura}>
        <span>{quando}</span>
        <strong>{valor}</strong>
      </p>

      <p className={styles.escala} aria-hidden="true">
        {maior > 0 ? `Topo: ${formatarPreco(maior)}` : 'Nenhuma venda no período'}
      </p>
      <div
        className={styles.barras}
        role="slider"
        tabIndex={0}
        aria-label={`${serie.titulo}: use as setas para ver cada ${unidade}`}
        aria-valuemin={0}
        aria-valuemax={pontos.length - 1}
        aria-valuenow={indice}
        aria-valuetext={`${ponto.rotuloDica}: ${valor}`}
        onPointerMove={apontar}
        onPointerDown={apontar}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setApontado(null)}
        onKeyDown={tecla}
      >
        {pontos.map((p, i) => (
          <span key={i} className={styles.coluna} data-ativa={i === indice || undefined}>
            <span
              className={styles.barra}
              data-venda={p.valorCentavos > 0 || undefined}
              data-parcial={(ultimoParcial && i === pontos.length - 1) || undefined}
              style={{ height: p.valorCentavos > 0 ? `max(6px, ${(p.valorCentavos / maior) * 100}%)` : '4px' }}
            />
          </span>
        ))}
      </div>

      <p className={styles.eixo} aria-hidden="true">
        <span>{pontos[0].rotuloDica}</span>
        {pontos.length > 1 && <span>{pontos[pontos.length - 1].rotuloDica}</span>}
      </p>

      <ul className={styles.legenda}>
        <li data-chave="venda">com venda</li>
        <li data-chave="vazio">sem venda</li>
        {ultimoParcial && <li data-chave="parcial">em andamento</li>}
      </ul>
    </div>
  )
}
