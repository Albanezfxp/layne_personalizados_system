import { DonutChart } from '../../../components/ui/DonutChart'
import { STATUS_PEDIDO } from '../../orders/statusPedido'
import type { ContagemStatus } from '../tipos'
import styles from './RoscaStatus.module.css'

interface RoscaStatusProps {
  contagens: ContagemStatus[]
  descricao: string
}

export function RoscaStatus({ contagens, descricao }: RoscaStatusProps) {
  const total = contagens.reduce((soma, c) => soma + c.quantidade, 0)
  const dados = contagens.map((c) => ({
    label: STATUS_PEDIDO[c.status].rotulo,
    value: c.quantidade,
    color: `var(--cor-status-${STATUS_PEDIDO[c.status].chave})`,
  }))
  const resumo = dados.map((d) => `${d.value} ${d.label.toLowerCase()}`).join(', ')

  return (
    <article className={styles.card}>
      <div className={styles.titulos}>
        <h2 className={styles.titulo}>Pedidos por status</h2>
        <p className={styles.descricao}>{descricao}</p>
      </div>

      <DonutChart
        data={dados}
        size={168}
        thickness={18}
        centerLabel={total === 1 ? 'pedido' : 'pedidos'}
        ariaLabel={`${total} pedidos: ${resumo}`}
      />
    </article>
  )
}
