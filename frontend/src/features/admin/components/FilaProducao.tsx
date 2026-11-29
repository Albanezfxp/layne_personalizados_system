import { memo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useLimiteDeItens } from '../../../lib/useLimiteDeItens'
import { ETAPAS_FILA, STATUS_PEDIDO } from '../../orders/statusPedido'
import { ImagemProduto } from '../../products/components/ImagemProduto'
import { produtoDoItem } from '../produtoDoItem'
import type { PedidoFila } from '../tipos'
import { useUrlArte } from '../useUrlArte'
import styles from './FilaProducao.module.css'

const ENTREGA = { RETIRADA: 'Retirada', ENTREGA: 'Envio' } as const

/** "2026-11-22" vira "22/11". */
function diaMes(iso: string | null) {
  if (!iso) return '—'
  const [, mes, dia] = iso.split('-')
  return `${dia}/${mes}`
}

/*
 * As miniaturas e o card são memorizados: trocar o período ou atualizar os dados não redesenha o
 * que continua igual. Cada resposta da API traz objetos novos, por isso as props são só textos.
 */
const Miniatura = memo(function Miniatura({ arteId }: { arteId: string }) {
  const { ref, url } = useUrlArte(arteId)
  return url ? <img className={styles.miniatura} src={url} alt="" /> : <span ref={ref} className={styles.miniatura} />
})

/** Pedido sem arte: o produto como ele é vendido. */
const MiniaturaProduto = memo(function MiniaturaProduto({ nome, variacao }: { nome?: string; variacao: string | null }) {
  const original = nome ? produtoDoItem({ productName: nome, variantName: variacao }) : null
  if (!original) return null
  return (
    <span className={`${styles.miniatura} ${styles.miniaturaProduto}`} aria-hidden="true">
      <ImagemProduto produto={original.produto} cor={original.cor} classNameArte={styles.miniaturaDesenho} />
    </span>
  )
})

export const FilaProducao = memo(function FilaProducao({ pedidos }: { pedidos: PedidoFila[] }) {
  const rolagemRef = useRef<HTMLDivElement>(null)
  useLimiteDeItens(rolagemRef, 9, 'tbody > tr')

  return (
    <article className={styles.card}>
      <div className={styles.topo}>
        <div className={styles.titulos}>
          <h2 className={styles.titulo} id="titulo-fila">
            Fila de produção
          </h2>
          <p className={styles.descricao}>Pedidos pagos em aberto, do mais antigo para o mais novo</p>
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
            <col className={styles.colPrazo} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Pedido</th>
              <th scope="col">Etapas</th>
              <th scope="col">Status</th>
              <th scope="col" className={styles.prazo}>
                Prazo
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
            {pedidos.map((p) => {
              const meta = STATUS_PEDIDO[p.status]
              return (
                <tr key={p.numero} data-status={meta.chave}>
                  <td className={styles.pedido}>
                    <div className={styles.pedidoConteudo}>
                      {p.previewId ? (
                        <Miniatura arteId={p.previewId} />
                      ) : (
                        <MiniaturaProduto
                          nome={p.primeiroItem?.productName}
                          variacao={p.primeiroItem?.variantName ?? null}
                        />
                      )}
                      <div className={styles.pedidoTextos}>
                        <span className={styles.linhaPrincipal}>
                          <strong>{p.numero}</strong> · {p.cliente}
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
                  <td className={styles.prazo}>
                    <span className={styles.prazoRotulo}>Prazo </span>
                    {diaMes(p.prazo)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </article>
  )
})
