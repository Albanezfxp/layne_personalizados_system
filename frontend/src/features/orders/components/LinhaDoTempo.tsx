import { cx } from '../../../utils/texto'
import { dataHora } from '../formatar'
import { ORDEM_STATUS } from '../statusPedido'
import type { StatusPedido, TipoEntrega } from '../tipos'
import styles from './LinhaDoTempo.module.css'

export interface MarcoStatus {
  toStatus: StatusPedido
  createdAt: string
}

interface LinhaDoTempoProps {
  status: StatusPedido
  entrega: TipoEntrega
  historico: MarcoStatus[]
}

/** O que cada etapa significa para o cliente (o rótulo muda entre retirada e entrega). */
function etapa(status: StatusPedido, entrega: TipoEntrega) {
  const retirada = entrega === 'RETIRADA'
  switch (status) {
    case 'RECEBIDO':
      return { titulo: 'Pedido recebido', apoio: 'Seu pedido chegou até a gente.' }
    case 'EM_PRODUCAO':
      return { titulo: 'Em produção', apoio: 'Sua peça está sendo feita.' }
    case 'PRONTO':
      return retirada
        ? { titulo: 'Pronto para retirada', apoio: 'Pode retirar na loja.' }
        : { titulo: 'Pronto', apoio: 'Aguardando a saída para entrega.' }
    case 'ENTREGUE':
      return retirada
        ? { titulo: 'Retirado', apoio: 'Pedido concluído. Obrigado!' }
        : { titulo: 'Entregue', apoio: 'Pedido concluído. Obrigado!' }
  }
}

/** Etapas do pedido, da primeira à última, com a data em que cada uma aconteceu. */
export function LinhaDoTempo({ status, entrega, historico }: LinhaDoTempoProps) {
  const atual = ORDEM_STATUS.indexOf(status)
  const concluido = status === 'ENTREGUE'

  return (
    <ol className={styles.linha} aria-label="Andamento do pedido">
      {ORDEM_STATUS.map((s, i) => {
        const feita = i < atual || (concluido && i === atual)
        const agora = i === atual && !concluido
        const { titulo, apoio } = etapa(s, entrega)
        // Vale o registro mais recente: uma etapa pode ter sido refeita.
        const quando = i <= atual ? historico.findLast((h) => h.toStatus === s)?.createdAt : undefined
        return (
          <li key={s} className={cx(styles.etapa, feita && styles.feita, agora && styles.agora)} aria-current={i === atual ? 'step' : undefined}>
            <span className={styles.marca} aria-hidden="true">
              {feita && (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              )}
            </span>
            <span className={styles.texto}>
              <span className={styles.titulo}>
                {titulo}
                <span className="sr-only">{feita ? ' (concluída)' : agora ? ' (etapa atual)' : ' (ainda não)'}</span>
              </span>
              {quando && (
                <time className={styles.quando} dateTime={quando}>
                  {dataHora(quando)}
                </time>
              )}
              {i === atual && <span className={styles.apoio}>{apoio}</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
