import { useState } from 'react'
import { CarregandoGota } from '../../components/ui/CarregandoGota'
import { CabecalhoAdmin } from '../../features/admin/components/CabecalhoAdmin'
import { FilaProducao } from '../../features/admin/components/FilaProducao'
import { GraficoVendas } from '../../features/admin/components/GraficoVendas'
import { IconeAdmin } from '../../features/admin/components/IconeAdmin'
import { ProdutosMaisVendidos } from '../../features/admin/components/ProdutosMaisVendidos'
import { RoscaStatus } from '../../features/admin/components/RoscaStatus'
import type { Indicador, Periodo } from '../../features/admin/tipos'
import { useVisaoGeral } from '../../features/admin/useVisaoGeral'
import { formatarPreco } from '../../utils/formatarPreco'
import styles from './VisaoGeralPage.module.css'

const fmtData = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const fmtMes = new Intl.DateTimeFormat('pt-BR', { month: 'long' })
const fmtNumero = new Intl.NumberFormat('pt-BR')

function capitalizar(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

const RESUMO_PERIODO: Record<Periodo, string> = {
  hoje: 'tudo que entrou pelo site hoje',
  '7d': 'tudo que entrou pelo site nos últimos 7 dias',
  mes: 'tudo que entrou pelo site neste mês',
}

function valorIndicador(k: Indicador) {
  return k.formato === 'moeda' ? formatarPreco(k.valor) : fmtNumero.format(k.valor)
}

export default function VisaoGeralPage() {
  const [periodo, setPeriodo] = useState<Periodo>('mes')
  const [hoje] = useState(() => new Date())
  const { dados, carregando, erro, recarregar } = useVisaoGeral(periodo)

  const periodos: Array<[Periodo, string]> = [
    ['hoje', 'Hoje'],
    ['7d', '7 dias'],
    ['mes', capitalizar(fmtMes.format(hoje))],
  ]

  return (
    <>
      <title>Visão geral · Painel Layne</title>

      <CabecalhoAdmin
        titulo="Visão geral"
        subtitulo={`${capitalizar(fmtData.format(hoje))} · ${RESUMO_PERIODO[periodo]}`}
        alertas={dados?.alertas}
        acoes={
          <div className={styles.seg} role="group" aria-label="Período">
            {periodos.map(([id, rotulo]) => (
              <button
                key={id}
                type="button"
                className={periodo === id ? styles.segAtivo : undefined}
                aria-pressed={periodo === id}
                onClick={() => setPeriodo(id)}
              >
                {rotulo}
              </button>
            ))}
          </div>
        }
      />

      {!dados && carregando && <CarregandoGota texto="Carregando o painel" />}

      {!dados && erro && (
        <div className={styles.estado} role="alert">
          <p>Não foi possível carregar o painel agora.</p>
          <button type="button" onClick={recarregar}>
            Tentar de novo
          </button>
        </div>
      )}

      {dados && erro && (
        <div className={styles.estado} role="alert">
          <p>Não foi possível atualizar os números deste período. Os dados abaixo podem estar desatualizados.</p>
          <button type="button" onClick={recarregar}>
            Tentar de novo
          </button>
        </div>
      )}

      {dados && (
        <div className={styles.dados}>
          {carregando && <CarregandoGota texto="Atualizando os números" local="sobre" />}
          <section className={styles.indicadores} aria-label="Indicadores do período" aria-busy={carregando}>
            {dados.indicadores.map((k) => (
              <article key={k.id} className={styles.indicador}>
                <span className={styles.icone} data-tom={k.tom}>
                  <IconeAdmin nome={k.icone} traco={1.9} />
                </span>
                <div className={styles.indicadorTexto}>
                  <h2 className={styles.indicadorRotulo}>{k.rotulo}</h2>
                  <p className={styles.indicadorValor}>{valorIndicador(k)}</p>
                  <p className={styles.indicadorApoio}>{k.apoio}</p>
                </div>
              </article>
            ))}
          </section>

          <section className={styles.linha} aria-label="Vendas e status">
            <GraficoVendas serie={dados.vendas} />
            <RoscaStatus
              contagens={dados.status}
              descricao={`Pedidos pagos em aberto e entregues em ${fmtMes.format(hoje)}`}
            />
          </section>

          <section className={styles.linha} aria-label="Produção e produtos">
            <FilaProducao pedidos={dados.fila} />

            <ProdutosMaisVendidos produtos={dados.maisVendidos} />
          </section>
        </div>
      )}
    </>
  )
}
