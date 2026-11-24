import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CabecalhoLoja } from '../../components/layout/CabecalhoLoja'
import { useCarrinho } from '../../features/cart/useCarrinho'
import { api } from '../../lib/api'
import { formatarPreco } from '../../utils/formatarPreco'
import styles from './PedidoPage.module.css'
import { Button } from '@/components/ui/Button'

/* Acompanhamento público do pedido: o link do e-mail traz um token não adivinhável. */

type StatusPedido = 'RECEBIDO' | 'EM_PRODUCAO' | 'PRONTO' | 'ENTREGUE'

interface Acompanhamento {
  number: number
  status: StatusPedido
  deliveryType: 'RETIRADA' | 'ENTREGA'
  total: string
  items: { productName: string; variantName: string | null; quantity: number; totalPrice: string }[]
}

const ROTULO_STATUS: Record<StatusPedido, string> = {
  RECEBIDO: 'Pedido recebido',
  EM_PRODUCAO: 'Em produção',
  PRONTO: 'Pronto',
  ENTREGUE: 'Entregue',
}

const centavos =(valor: string) => Math.round(Number(valor) * 100)

export default function PedidoPage() {
  const { token = '' } = useParams()
  const { quantidade } = useCarrinho()
  const [pedido, setPedido] = useState<Acompanhamento | null>(null)
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'naoEncontrado'>('carregando')

  useEffect(() => {
    let ativo = true
    api<Acompanhamento>(`/orders/tracking/${encodeURIComponent(token)}`)
      .then((dados) => {
        if (!ativo) return
        setPedido(dados)
        setEstado('ok')
      })
      .catch(() => ativo && setEstado('naoEncontrado'))
    return () => {
      ativo = false
    }
  }, [token])

  return (
    <div className={styles.pagina}>
      <title>{pedido ? `Pedido #${pedido.number} · Layne Personalizados` : 'Acompanhar pedido · Layne Personalizados'}</title>
      <CabecalhoLoja quantidadeCarrinho={quantidade} onAbrirCarrinho={() => undefined} />
      <main className={styles.principal}>
        {estado === 'carregando' && <p className={styles.apoio}>Buscando o seu pedido…</p>}

        {estado === 'naoEncontrado' && (
          <>
            <h1 className={styles.titulo}>Pedido não encontrado</h1>
            <p className={styles.apoio}>Confira o link que enviamos por e-mail.</p>
            <Button to="/catalogo" >
              Ver o catálogo
            </Button>
          </>
        )}

        {estado === 'ok' && pedido && (
          <>
            <p className={styles.apoio}>Pedido #{pedido.number}</p>
            <h1 className={styles.titulo}>{ROTULO_STATUS[pedido.status]}</h1>
            <p className={styles.apoio}>
              {pedido.deliveryType === 'RETIRADA' ? 'Retirada na loja.' : 'Entrega no endereço informado.'} Avisamos por e-mail a cada etapa.
            </p>
            <ul className={styles.itens}>
              {pedido.items.map((item, i) => (
                <li key={i}>
                  <span>
                    {item.quantity}× {item.productName}
                    {item.variantName && <small> · {item.variantName}</small>}
                  </span>
                  <span>{formatarPreco(centavos(item.totalPrice))}</span>
                </li>
              ))}
            </ul>
            <p className={styles.total}>
              <span>Total</span>
              <strong>{formatarPreco(centavos(pedido.total))}</strong>
            </p>
          </>
        )}
      </main>
    </div>
  )
}
