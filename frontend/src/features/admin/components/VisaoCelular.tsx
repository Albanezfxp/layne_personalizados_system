import { useRef, useState, type KeyboardEvent, type TouchEvent } from 'react'
import { AnimatedNumber } from '../../../components/ui/AnimatedNumber'
import { formatarPreco } from '../../../utils/formatarPreco'
import type { Indicador, VisaoGeral } from '../tipos'
import { useValores } from '../ValoresContext'
import { GraficoVendas } from './GraficoVendas'
import { ProdutosMaisVendidos } from './ProdutosMaisVendidos'
import { RitmoVendas } from './RitmoVendas'
import { RoscaStatus } from './RoscaStatus'
import { AvisoValoresOcultos, ValorOculto } from './ValoresOcultos'
import styles from './VisaoCelular.module.css'

const valorDe = (k: Indicador, bloqueado: boolean) => {
  if (k.formato !== 'moeda') return <AnimatedNumber value={k.valor ?? 0} />
  return bloqueado || k.valor === null ? <ValorOculto /> : <AnimatedNumber value={k.valor} formatar={formatarPreco} />
}
const APOIO_OCULTO = 'Visível só para o proprietário'

/** Trancado: sem a senha do proprietário, ou com os dados ainda sem os valores. */
function useBloqueado(dados: VisaoGeral) {
  const { liberado } = useValores()
  return !liberado || Boolean(dados.valoresBloqueados)
}

/** O primeiro indicador em destaque, com as barras do período, e os demais em pingos. */
export function ResumoPeriodo({ dados }: { dados: VisaoGeral }) {
  const bloqueado = useBloqueado(dados)
  const [destaque, ...outros] = dados.indicadores
  if (!destaque) return null

  return (
    <section className={styles.resumo} aria-label="Indicadores do período">
      <div className={styles.destaque}>
        <h2 className={styles.destaqueRotulo}>{destaque.rotulo}</h2>
        <p className={styles.destaqueValor}>{valorDe(destaque, bloqueado)}</p>
        <p className={styles.destaqueApoio}>
          {bloqueado && destaque.formato === 'moeda' ? APOIO_OCULTO : destaque.apoio}
        </p>
      </div>

      <div className={styles.ritmo}>
        {bloqueado ? (
          <AvisoValoresOcultos
            titulo={dados.vendas.titulo.replace('Vendas', 'Faturamento')}
            texto="O gráfico e o ticket médio são visíveis só para o proprietário."
            escuro
            comBotao={false}
          />
        ) : (
          <RitmoVendas serie={dados.vendas} />
        )}
      </div>

      <ul className={styles.pingos}>
        {outros.map((k) => (
          <li key={k.id} data-tom={k.tom}>
            <span className={styles.pingo} aria-hidden="true" />
            <strong>{valorDe(k, bloqueado)}</strong>
            <h2>{k.rotulo}</h2>
            <p>{bloqueado && k.formato === 'moeda' ? 'Oculto' : k.apoio}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

const ABAS = ['vendas', 'status', 'produtos'] as const

/** Um gráfico por vez. Cada aba já mostra o seu número, e o painel aceita arrastar. */
export function GraficosPeriodo({ dados, descricaoStatus }: { dados: VisaoGeral; descricaoStatus: string }) {
  const [{ atual, sentido }, setEstado] = useState({ atual: 0, sentido: 1 })
  const toque = useRef<{ x: number; y: number } | null>(null)
  const bloqueado = useBloqueado(dados)

  const pedidos = dados.vendas.pontos.reduce((soma, p) => soma + p.pedidos, 0)
  const abertos = dados.status.reduce((soma, c) => soma + (c.status === 'ENTREGUE' ? 0 : c.quantidade), 0)
  const campeao = dados.maisVendidos[0]?.quantidade ?? 0
  const numeros = [
    ['Vendas', pedidos, pedidos === 1 ? 'pedido' : 'pedidos'],
    ['Status', abertos, 'em aberto'],
    ['Campeão', campeao, 'un.'],
  ] as const

  function ir(indice: number) {
    const novo = Math.max(0, Math.min(ABAS.length - 1, indice))
    if (novo !== atual) setEstado({ atual: novo, sentido: novo > atual ? 1 : -1 })
    return novo
  }

  function tecla(e: KeyboardEvent) {
    const passo = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!passo) return
    e.preventDefault()
    document.getElementById(`grafico-aba-${ABAS[ir(atual + passo)]}`)?.focus()
  }

  function inicio(e: TouchEvent) {
    // Arrastar sobre o gráfico de vendas percorre os dias, não troca de aba.
    const noGrafico = (e.target as Element).closest('[role="slider"]')
    toque.current = noGrafico ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }

  function fim(e: TouchEvent) {
    if (!toque.current) return
    const dx = e.changedTouches[0].clientX - toque.current.x
    const dy = e.changedTouches[0].clientY - toque.current.y
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) ir(atual + (dx < 0 ? 1 : -1))
  }

  const aba = ABAS[atual]

  return (
    <section className={styles.graficos} aria-label="Gráficos do período">
      <div className={styles.abas} role="tablist" aria-label="Escolha o gráfico">
        {numeros.map(([rotulo, numero, unidade], i) => (
          <button
            key={rotulo}
            id={`grafico-aba-${ABAS[i]}`}
            type="button"
            role="tab"
            aria-selected={i === atual}
            aria-controls="grafico-painel"
            tabIndex={i === atual ? 0 : -1}
            onClick={() => ir(i)}
            onKeyDown={tecla}
          >
            <span>{rotulo}</span>
            <strong>{numero}</strong>
            <small>{unidade}</small>
          </button>
        ))}
      </div>

      <div
        key={aba}
        id="grafico-painel"
        role="tabpanel"
        aria-labelledby={`grafico-aba-${aba}`}
        className={styles.painel}
        style={{ ['--sentido' as string]: sentido }}
        onTouchStart={inicio}
        onTouchEnd={fim}
      >
        {aba === 'vendas' &&
          (bloqueado ? (
            <AvisoValoresOcultos titulo={dados.vendas.titulo.replace('Vendas', 'Faturamento')} />
          ) : (
            <GraficoVendas serie={dados.vendas} />
          ))}
        {aba === 'status' && <RoscaStatus contagens={dados.status} descricao={descricaoStatus} />}
        {aba === 'produtos' && <ProdutosMaisVendidos produtos={dados.maisVendidos} />}
      </div>
    </section>
  )
}
