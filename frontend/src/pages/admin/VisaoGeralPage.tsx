import { useState } from 'react'
import { CarregandoGota } from '../../components/ui/CarregandoGota'
import { CabecalhoAdmin } from '../../features/admin/components/CabecalhoAdmin'
import { FilaProducao } from '../../features/admin/components/FilaProducao'
import { ProdutosMaisVendidos } from '../../features/admin/components/ProdutosMaisVendidos'
import { RoscaStatus } from '../../features/admin/components/RoscaStatus'
import { SeletorPeriodo } from '../../features/admin/components/SeletorPeriodo'
import { GraficosPeriodo, ResumoPeriodo } from '../../features/admin/components/VisaoCelular'
import { ehPeriodoFixo, rotuloDaFaixa } from '../../features/admin/filtroPeriodo'
import type { FiltroPeriodo, Periodo } from '../../features/admin/tipos'
import { useVisaoGeral } from '../../features/admin/useVisaoGeral'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import styles from './VisaoGeralPage.module.css'

const fmtData = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const fmtMes = new Intl.DateTimeFormat('pt-BR', { month: 'long' })

function capitalizar(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

const RESUMO_PERIODO: Record<Periodo, string> = {
  hoje: 'tudo que entrou pelo site hoje',
  '7d': 'tudo que entrou pelo site nos últimos 7 dias',
  mes: 'tudo que entrou pelo site neste mês',
}

/** "tudo que entrou pelo site em 12 nov" / "de 12 nov a 20 nov". */
function resumoDoFiltro(filtro: FiltroPeriodo, hoje: Date) {
  if (ehPeriodoFixo(filtro)) return RESUMO_PERIODO[filtro]
  const rotulo = rotuloDaFaixa(filtro, hoje)
  return filtro.de === filtro.ate
    ? `tudo que entrou pelo site em ${rotulo}`
    : `tudo que entrou pelo site de ${rotulo.replace(' – ', ' a ')}`
}

export default function VisaoGeralPage() {
  const [filtro, setFiltro] = useState<FiltroPeriodo>('mes')
  const [hoje] = useState(() => new Date())
  const { dados, carregando, erro, recarregar } = useVisaoGeral(filtro)
  const celular = useMediaQuery('(max-width: 700px)')
  const descricaoStatus = `Pedidos pagos em aberto e entregues em ${fmtMes.format(hoje)}`

  return (
    <>
      <title>Visão geral · Painel Layne</title>

      <CabecalhoAdmin
        titulo="Visão geral"
        subtitulo={`${capitalizar(fmtData.format(hoje))} · ${resumoDoFiltro(filtro, hoje)}`}
        alertas={dados?.alertas}
        acoes={<SeletorPeriodo valor={filtro} onMudar={setFiltro} rotuloMes={capitalizar(fmtMes.format(hoje))} />}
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
          <ResumoPeriodo dados={dados} />
          {celular ? (
            <>
              <GraficosPeriodo dados={dados} descricaoStatus={descricaoStatus} />
              <section aria-label="Produção">
                <FilaProducao pedidos={dados.fila} />
              </section>
            </>
          ) : (
            // No computador as barras do resumo já são o gráfico de vendas.
            <section className={styles.linha} aria-label="Produção, status e produtos">
              <FilaProducao pedidos={dados.fila} />
              <div className={styles.lateral}>
                <RoscaStatus contagens={dados.status} descricao={descricaoStatus} />
                <ProdutosMaisVendidos produtos={dados.maisVendidos} />
              </div>
            </section>
          )}
        </div>
      )}
    </>
  )
}
