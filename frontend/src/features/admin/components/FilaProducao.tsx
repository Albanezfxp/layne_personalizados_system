import { memo, useMemo, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLimiteDeItens } from '../../../lib/useLimiteDeItens'
import { ETAPAS_FILA, STATUS_PEDIDO } from '../../orders/statusPedido'
import { TempoDoPedido } from '../../orders/components/TempoDoPedido'
import type { PedidoFila } from '../tipos'
import styles from './FilaProducao.module.css'

const ENTREGA = { RETIRADA: 'Retirada', ENTREGA: 'Envio' } as const

/* O card é memorizado: trocar o período ou atualizar os dados não redesenha o que continua igual. */
export const FilaProducao = memo(function FilaProducao({ pedidos }: { pedidos: PedidoFila[] }) {
  const rolagemRef = useRef<HTMLDivElement>(null)
  const navegar = useNavigate()
  useLimiteDeItens(rolagemRef, 9, 'tbody > tr')
  // Só neste resumo a etapa não agrupa: do mais recente para o mais antigo.
  const emOrdem = useMemo(() => [...pedidos].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)), [pedidos])

  return (
    <article className={styles.card}>
      <div className={styles.topo}>
        <div className={styles.titulos}>
          <h2 className={styles.titulo} id="titulo-fila">
            Fila de produção
          </h2>
          <p className={styles.descricao}>Pedidos pagos em aberto, os mais recentes primeiro</p>
        </div>
        <Link to="/admin/producao" className={styles.verTudo}>
          Ver fila completa
        </Link>
      </div>

      {/* Focável quando passa de 9, para rolar também pelo teclado. */}
      <div
        ref={rolagemRef}
        className={`${styles.rolagem} rolagem`}
        role="group"
        aria-labelledby="titulo-fila"
        tabIndex={pedidos.length > 9 ? 0 : undefined}
      >
        <table className={styles.tabela} aria-labelledby="titulo-fila">
          <colgroup>
            <col />
            <col className={styles.colEtapas} />
            <col className={styles.colStatus} />
            <col className={styles.colFeito} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Pedido</th>
              <th scope="col">Etapas</th>
              <th scope="col">Status</th>
              <th scope="col" className={styles.feito}>
                Feito
              </th>
            </tr>
          </thead>
          <tbody>
            {pedidos.length === 0 && (
              <tr>
                <td colSpan={4} className={styles.linhaApoio}>
                  Nenhum pedido pago em aberto.
                </td>
              </tr>
            )}
            {emOrdem.map((p) => {
              const meta = STATUS_PEDIDO[p.status]
              return (
                // A linha inteira abre a ficha; o link no número atende teclado e leitor de tela.
                <tr key={p.numero} data-status={meta.chave} onClick={() => navegar(`/admin/producao?pedido=${p.id}`)}>
                  <td className={styles.pedido}>
                    <div className={styles.pedidoConteudo}>
                      <div className={styles.pedidoTextos}>
                        <span className={styles.linhaPrincipal}>
                          <Link to={`/admin/producao?pedido=${p.id}`} onClick={(e) => e.stopPropagation()}>
                            <strong>{p.numero}</strong>
                          </Link>{' '}
                          · {p.cliente}
                        </span>
                        <span className={styles.linhaApoio}>
                          {p.produto} × {p.quantidade} · {ENTREGA[p.entrega]}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className={styles.etapasCelula}>
                    <span className={styles.etapas} role="img" aria-label={`Etapa ${meta.etapa} de ${ETAPAS_FILA}`}>
                      {Array.from({ length: ETAPAS_FILA }, (_, i) => (
                        <span key={i} className={styles.segmento} data-cheio={i < meta.etapa} />
                      ))}
                    </span>
                  </td>
                  <td className={styles.statusCelula}>
                    <span className={styles.pilula}>{meta.rotulo}</span>
                  </td>
                  <td className={styles.feito}>
                    <span className={styles.feitoRotulo}>Feito </span>
                    <TempoDoPedido iso={p.criadoEm} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* No celular a lista não rola por dentro: o restante fica a um toque. */}
      {pedidos.length > 9 && (
        <Link to="/admin/producao" className={styles.verMais}>
          Ver mais {pedidos.length - 9} na fila
        </Link>
      )}
    </article>
  )
})
