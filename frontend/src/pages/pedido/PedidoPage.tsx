import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CabecalhoLoja } from '../../components/layout/CabecalhoLoja'
import { useCarrinho } from '../../features/cart/useCarrinho'
import { LinhaDoTempo, type MarcoStatus } from '../../features/orders/components/LinhaDoTempo'
import { ROTULO_PAGAMENTO } from '../../features/orders/statusPedido'
import type { StatusPagamento, StatusPedido, TipoEntrega } from '../../features/orders/tipos'
import { api, ErroApi } from '../../lib/api'
import { useWhatsappSuporte } from '../../features/configuracoes/configuracoesPublicas'
import { formatarPreco } from '../../utils/formatarPreco'
import styles from './PedidoPage.module.css'
import { Button } from '@/components/ui/Button'
import { CarregandoGota } from '@/components/ui/CarregandoGota'

/* Acompanhamento público do pedido: o link do e-mail traz um token não adivinhável. */

interface Acompanhamento {
  number: number
  status: StatusPedido
  paymentStatus: StatusPagamento
  deliveryType: TipoEntrega
  total: string
  statusHistory?: MarcoStatus[]
  items: {
    productName: string
    variantName: string | null
    quantity: number
    totalPrice: string
    /** URL temporária da arte enviada; nula quando o item não tem arte. */
    previewUrl?: string | null
  }[]
}

/** "naoEncontrado" é o link errado (404); "falha" é não ter conseguido perguntar (rede, servidor). */
type Resultado = { tipo: 'ok'; pedido: Acompanhamento } | { tipo: 'naoEncontrado' } | { tipo: 'falha' }

const centavos = (valor: string) => Math.round(Number(valor) * 100)

/** Leva o foco ao título quando o resultado chega, para o leitor de tela anunciar. */
const focar = (titulo: HTMLHeadingElement | null) => titulo?.focus({ preventScroll: true })

export default function PedidoPage() {
  const whatsapp = useWhatsappSuporte()
  const { token = '' } = useParams()
  const { quantidade } = useCarrinho()
  const [tentativa, setTentativa] = useState(0)
  // A resposta guarda a que pedido pertence: outro token ou nova tentativa volta ao carregamento.
  const chave = `${token}#${tentativa}`
  const [resposta, setResposta] = useState<{ chave: string; resultado: Resultado } | null>(null)

  useEffect(() => {
    let ativo = true
    const responder = (resultado: Resultado) => ativo && setResposta({ chave, resultado })
    api<Acompanhamento>(`/orders/tracking/${encodeURIComponent(token)}`)
      .then((pedido) => responder({ tipo: 'ok', pedido }))
      .catch((erro: unknown) => responder({ tipo: erro instanceof ErroApi && erro.status === 404 ? 'naoEncontrado' : 'falha' }))
    return () => {
      ativo = false
    }
  }, [token, chave])

  const resultado = resposta?.chave === chave ? resposta.resultado : null
  const pedido = resultado?.tipo === 'ok' ? resultado.pedido : null

  return (
    <div className={styles.pagina}>
      <title>{pedido ? `Pedido #${pedido.number} · Layne Personalizados` : 'Acompanhar pedido · Layne Personalizados'}</title>
      <CabecalhoLoja quantidadeCarrinho={quantidade} onAbrirCarrinho={() => undefined} />
      <main className={styles.principal}>
        {!resultado && <CarregandoGota texto="Buscando o seu pedido" local={tentativa ? 'bloco' : undefined} />}

        {resultado?.tipo === 'naoEncontrado' && (
          <>
            <h1 className={styles.titulo} ref={focar} tabIndex={-1}>
              Pedido não encontrado
            </h1>
            <p className={styles.apoio}>Confira o link que enviamos por e-mail.</p>
            <div className={styles.acoes}>
              <Button to="/catalogo">Ver o catálogo</Button>
              <a className={styles.whats} href={whatsapp.link('Oi! Não consegui abrir o link do meu pedido.')} target="_blank" rel="noopener noreferrer">
                Falar no WhatsApp
              </a>
            </div>
          </>
        )}

        {resultado?.tipo === 'falha' && (
          <>
            <h1 className={styles.titulo} ref={focar} tabIndex={-1}>
              Não conseguimos carregar agora
            </h1>
            <p className={styles.apoio}>
              Seu link continua valendo. Confira a sua internet e tente de novo em instantes.
            </p>
            <div className={styles.acoes}>
              <Button onClick={() => setTentativa((n) => n + 1)}>Tentar de novo</Button>
              <a className={styles.whats} href={whatsapp.link('Oi! A página do meu pedido não está carregando.')} target="_blank" rel="noopener noreferrer">
                Falar no WhatsApp
              </a>
            </div>
          </>
        )}

        {pedido && (
          <>
            <p className={styles.apoio}>Acompanhe seu pedido</p>
            <h1 className={styles.titulo} ref={focar} tabIndex={-1}>
              Pedido #{pedido.number}
            </h1>
            <p className={styles.apoio}>
              {pedido.deliveryType === 'RETIRADA' ? 'Retirada na loja.' : 'Entrega no endereço informado.'}
              {pedido.status !== 'ENTREGUE' && ' Avisamos por e-mail a cada etapa.'}
            </p>

            {pedido.paymentStatus !== 'PAGO' && (
              <p className={styles.pagamento}>
                <strong>{ROTULO_PAGAMENTO[pedido.paymentStatus]}.</strong>
                {pedido.paymentStatus === 'REEMBOLSADO'
                  ? ' O valor deste pedido foi devolvido.'
                  : ' A produção começa depois do pagamento confirmado.'}
              </p>
            )}

            <LinhaDoTempo status={pedido.status} entrega={pedido.deliveryType} historico={pedido.statusHistory ?? []} />

            <ul className={styles.itens}>
              {pedido.items.map((item, i) => (
                <li key={i}>
                  {item.previewUrl && <img className={styles.arte} src={item.previewUrl} alt={`Arte de ${item.productName}`} />}
                  <span className={styles.itemNome}>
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
            <a
              className={styles.whats}
              href={whatsapp.link(`Oi! Tenho uma dúvida sobre o pedido #${pedido.number}.`)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Dúvidas? Falar no WhatsApp
            </a>
          </>
        )}
      </main>
    </div>
  )
}
