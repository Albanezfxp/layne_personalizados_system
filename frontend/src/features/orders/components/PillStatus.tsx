import { STATUS_PEDIDO } from '../statusPedido'
import type { StatusPedido } from '../tipos'
import styles from './PillStatus.module.css'

/** Selo colorido do status do pedido: ponto + rótulo (a cor nunca vai sozinha). */
export function PillStatus({ status }: { status: StatusPedido }) {
  const meta = STATUS_PEDIDO[status]
  return (
    <span className={styles.pill} data-status={meta.chave}>
      {meta.rotulo}
    </span>
  )
}
