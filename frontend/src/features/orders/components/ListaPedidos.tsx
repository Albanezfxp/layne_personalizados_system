import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { CarregandoGota } from '@/components/ui/CarregandoGota'
import { useLimiteDeItens } from '@/lib/useLimiteDeItens'
import { haQuanto } from '../formatar'
import { codigoPedido } from '../statusPedido'
import type { PedidoResumo } from '../tipos'
import { PillStatus } from './PillStatus'
import styles from './ListaPedidos.module.css'

interface ListaPedidosProps {
  pedidos: PedidoResumo[]
  ativoId: string | undefined
  carregando: boolean
  primeiraCarga: boolean
  erro: boolean
  /** Há uma resposta anterior: um erro agora é de atualização. */
  temDados: boolean
  /** Monta o link de um pedido (mantém busca e filtro na URL). */
  hrefPedido: (id: string) => string
  onRecarregar: () => void
}

export function ListaPedidos({
  pedidos,
  ativoId,
  carregando,
  primeiraCarga,
  erro,
  temDados,
  hrefPedido,
  onRecarregar,
}: ListaPedidosProps) {
  const listaRef = useRef<HTMLUListElement>(null)
  useLimiteDeItens(listaRef)

  return (
    <section className={styles.lista} aria-label="Lista de pedidos">
      {erro && (
        <div className={styles.aviso} role="alert">
          <p>
            {temDados
              ? 'Não foi possível atualizar os pedidos. A lista abaixo pode estar desatualizada.'
              : 'Não foi possível carregar os pedidos.'}
          </p>
          <Button variante="contorno" tamanho="compacto" onClick={onRecarregar}>
            Tentar de novo
          </Button>
        </div>
      )}

      {!carregando && !erro && pedidos.length === 0 && <p className={styles.aviso} role="status">
          Nenhum pedido encontrado.
        </p>}

      <div className={styles.area}>
        {carregando && (
          <CarregandoGota
            texto={temDados ? 'Atualizando os pedidos' : 'Carregando pedidos'}
            local={primeiraCarga ? undefined : pedidos.length ? 'sobre' : 'bloco'}
          />
        )}
        <ul ref={listaRef} className={`${styles.itens} rolagem`}>
          {pedidos.map((p) => (
            <li key={p.id}>
              <Link
                to={hrefPedido(p.id)}
                className={styles.item}
                aria-current={p.id === ativoId ? 'true' : undefined}
              >
                <span className={styles.codigo}>{codigoPedido(p.number)}</span>
                <span className={styles.quando}>{haQuanto(p.createdAt)}</span>
                <span className={styles.cliente}>{p.customer.name}</span>
                <span className={styles.situacao}>
                  <PillStatus status={p.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
