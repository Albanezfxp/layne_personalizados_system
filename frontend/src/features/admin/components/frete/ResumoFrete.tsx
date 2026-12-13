import { Link } from 'react-router-dom'
import { AnimatedNumber } from '../../../../components/ui/AnimatedNumber'
import { formatarPreco } from '../../../../utils/formatarPreco'
import { emCentavos, type BairroFrete, type ResumoFrete as Resumo } from '../../useFretePainel'
import { useValores } from '../../ValoresContext'
import { BotaoVerValores, ValorOculto } from '../ValoresOcultos'
import styles from './frete.module.css'

interface ResumoFreteProps {
  resumo: Resumo
  bairros: BairroFrete[]
}

const TOPO = 5

/** Os números do período e os bairros que mais pediram entrega. */
export function ResumoFrete({ resumo, bairros }: ResumoFreteProps) {
  const { liberado } = useValores()
  const periodo = `Últimos ${resumo.dias} dias · só pedidos pagos`
  const total = resumo.entregas + resumo.retiradas
  const maisPedidos = bairros
    .filter((b) => b.pedidos > 0)
    .sort((a, b) => b.pedidos - a.pedidos || a.nome.localeCompare(b.nome, 'pt-BR'))
    .slice(0, TOPO)

  return (
    <>
      <section className={styles.numeros} aria-label="Números do frete">
        <div className={styles.numero}>
          <span className={styles.numeroRotulo}>Bairros atendidos</span>
          <strong className={styles.numeroValor}><AnimatedNumber value={resumo.bairrosAtendidos} /></strong>
          <span className={styles.numeroApoio}>em {resumo.grupos} {resumo.grupos === 1 ? 'grupo' : 'grupos'} de frete</span>
        </div>

        <div className={styles.numero} data-atencao={resumo.bairrosAConfirmar > 0 || undefined}>
          <span className={styles.numeroRotulo}>Valores a confirmar</span>
          <strong className={styles.numeroValor}><AnimatedNumber value={resumo.bairrosAConfirmar} /></strong>
          <span className={styles.numeroApoio}>
            {resumo.bairrosAConfirmar > 0 ? (
              <Link to="/admin/frete?aba=entrega&ver=confirmar">Ver os bairros</Link>
            ) : (
              'Tudo confirmado'
            )}
          </span>
        </div>

        <div className={styles.numero}>
          <span className={styles.numeroRotulo}>Entregas</span>
          <strong className={styles.numeroValor}><AnimatedNumber value={resumo.entregas} /></strong>
          <span className={styles.numeroApoio}>{periodo}</span>
        </div>

        <div className={styles.numero}>
          <span className={styles.numeroRotulo}>Retiradas</span>
          <strong className={styles.numeroValor}><AnimatedNumber value={resumo.retiradas} /></strong>
          <span className={styles.numeroApoio}>
            {total > 0 ? `${Math.round((resumo.retiradas / total) * 100)}% dos pedidos` : periodo}
          </span>
        </div>

        <div className={styles.numero}>
          <span className={styles.numeroRotulo}>Frete arrecadado</span>
          <strong className={styles.numeroValor}>
            {liberado && resumo.freteArrecadado !== null ? (
              <AnimatedNumber value={emCentavos(resumo.freteArrecadado)} formatar={formatarPreco} />
            ) : (
              <ValorOculto />
            )}
          </strong>
          <span className={styles.numeroApoio}>{periodo}</span>
          {!(liberado && resumo.freteArrecadado !== null) && <BotaoVerValores />}
        </div>
      </section>

      <section className={`${styles.card} ${styles.painel}`} aria-labelledby="titulo-ranking">
        <h2 id="titulo-ranking" className={styles.painelTitulo}>
          Bairros com mais entregas
        </h2>
        {maisPedidos.length === 0 ? (
          <p className={styles.painelApoio}>Nenhuma entrega paga nos últimos {resumo.dias} dias.</p>
        ) : (
          <ol className={styles.ranking}>
            {maisPedidos.map((b) => (
              <li key={b.id}>
                <span>
                  {b.nome} <span className={styles.rankingCidade}>· {b.cidade}</span>
                </span>
                <strong>{b.pedidos} {b.pedidos === 1 ? 'pedido' : 'pedidos'}</strong>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  )
}
