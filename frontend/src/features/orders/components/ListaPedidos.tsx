import { useId } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { haQuanto } from '../formatar'
import { codigoPedido, estaNaFila, ROTULO_PAGAMENTO, STATUS_PEDIDO } from '../statusPedido'
import type { PedidoResumo, StatusPedido } from '../tipos'
import { PillStatus } from './PillStatus'
import styles from './ListaPedidos.module.css'

/** Valor do filtro que mostra só pedidos sem pagamento confirmado. */
export const FILTRO_SEM_PAGAMENTO = 'SEM_PAGAMENTO'

interface ListaPedidosProps {
  pedidos: PedidoResumo[]
  ativoId: string | undefined
  carregando: boolean
  erro: boolean
  busca: string
  filtro: string
  /** Monta o link de um pedido (mantém busca e filtro na URL). */
  hrefPedido: (id: string) => string
  onBusca: (valor: string) => void
  onFiltro: (valor: string) => void
  onRecarregar: () => void
}

export function ListaPedidos({
  pedidos,
  ativoId,
  carregando,
  erro,
  busca,
  filtro,
  hrefPedido,
  onBusca,
  onFiltro,
  onRecarregar,
}: ListaPedidosProps) {
  const idBusca = useId()
  const idFiltro = useId()

  return (
    <section className={styles.lista} aria-label="Lista de pedidos">
      <div className={styles.ferramentas}>
        <label htmlFor={idBusca} className="sr-only">
          Buscar por número ou cliente
        </label>
        <input
          id={idBusca}
          className={styles.campo}
          type="search"
          placeholder="Número ou cliente"
          value={busca}
          onChange={(e) => onBusca(e.target.value)}
          autoComplete="off"
        />
        <Select
          id={idFiltro}
          rotulo="Filtrar por status"
          rotuloOculto
          classeCampo={styles.filtro}
          value={filtro}
          onChange={(e) => onFiltro(e.target.value)}
        >
          <option value="">Todos</option>
          {(Object.keys(STATUS_PEDIDO) as StatusPedido[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_PEDIDO[s].rotulo}
            </option>
          ))}
          <option value={FILTRO_SEM_PAGAMENTO}>Sem pagamento</option>
        </Select>
      </div>

      {carregando && <p className={styles.aviso}>Carregando pedidos…</p>}

      {erro && (
        <div className={styles.aviso} role="alert">
          <p>Não foi possível carregar os pedidos.</p>
          <Button variante="contorno" tamanho="compacto" onClick={onRecarregar}>
            Tentar de novo
          </Button>
        </div>
      )}

      {!carregando && !erro && pedidos.length === 0 && <p className={styles.aviso}>Nenhum pedido encontrado.</p>}

      <ul className={styles.itens}>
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
                {estaNaFila(p) ? (
                  <PillStatus status={p.status} />
                ) : (
                  <span className={styles.semPagamento}>{ROTULO_PAGAMENTO[p.paymentStatus]}</span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
