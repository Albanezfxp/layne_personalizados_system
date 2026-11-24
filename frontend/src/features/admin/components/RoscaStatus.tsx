import { useState } from 'react'
import { STATUS_PEDIDO } from '../statusPedido'
import type { ContagemStatus, StatusPedido } from '../tipos'
import styles from './RoscaStatus.module.css'

const RAIO = 60
const CIRCUNFERENCIA = 2 * Math.PI * RAIO
/** Espaço de superfície entre fatias, no comprimento do traço. */
const VAO = 2

interface RoscaStatusProps {
  contagens: ContagemStatus[]
  descricao: string
}

export function RoscaStatus({ contagens, descricao }: RoscaStatusProps) {
  const [ativo, setAtivo] = useState<StatusPedido | null>(null)
  const total = contagens.reduce((soma, c) => soma + c.quantidade, 0)

  const comprimentos = contagens.map((c) => (total ? (c.quantidade / total) * CIRCUNFERENCIA : 0))
  const fatias = contagens.map((c, i) => ({
    ...c,
    traco: Math.max(comprimentos[i] - VAO, 0),
    deslocamento: -comprimentos.slice(0, i).reduce((soma, n) => soma + n, 0),
  }))

  const emDestaque = ativo ? contagens.find((c) => c.status === ativo) : null
  const resumo = contagens
    .map((c) => `${c.quantidade} ${STATUS_PEDIDO[c.status].rotulo.toLowerCase()}`)
    .join(', ')

  return (
    <article className={styles.card}>
      <div className={styles.titulos}>
        <h2 className={styles.titulo}>Pedidos por status</h2>
        <p className={styles.descricao}>{descricao}</p>
      </div>

      <div className={styles.rosca}>
        <svg width="168" height="168" viewBox="0 0 160 160" role="img" aria-label={`${total} pedidos: ${resumo}`}>
          <g transform="rotate(-90 80 80)" fill="none" strokeWidth="18">
            {fatias.map((f) => (
              <circle
                key={f.status}
                className={styles.fatia}
                data-status={STATUS_PEDIDO[f.status].chave}
                data-apagada={ativo !== null && ativo !== f.status}
                cx="80"
                cy="80"
                r={RAIO}
                strokeDasharray={`${f.traco.toFixed(1)} ${CIRCUNFERENCIA.toFixed(0)}`}
                strokeDashoffset={f.deslocamento.toFixed(1)}
                onPointerEnter={() => setAtivo(f.status)}
                onPointerLeave={() => setAtivo(null)}
              />
            ))}
          </g>
        </svg>
        <div className={styles.centro} aria-hidden="true">
          <span className={styles.total}>{emDestaque ? emDestaque.quantidade : total}</span>
          <span className={styles.totalRotulo}>
            {emDestaque ? STATUS_PEDIDO[emDestaque.status].rotulo.toLowerCase() : 'pedidos'}
          </span>
        </div>
      </div>

      <ul className={styles.legenda}>
        {contagens.map((c) => (
          <li
            key={c.status}
            data-apagada={ativo !== null && ativo !== c.status}
            onPointerEnter={() => setAtivo(c.status)}
            onPointerLeave={() => setAtivo(null)}
          >
            <span className={styles.amostra} data-status={STATUS_PEDIDO[c.status].chave} aria-hidden="true" />
            <span className={styles.rotulo}>{STATUS_PEDIDO[c.status].rotulo}</span>
            <span className={styles.quantidade}>{c.quantidade}</span>
          </li>
        ))}
      </ul>
    </article>
  )
}
