import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icone } from '../../../components/ui/Icone'
import { useConfiguracoesPublicas } from '../../configuracoes/configuracoesPublicas'
import { nomeCompleto } from '../../products/catalogo'
import { formatarPreco } from '../../../utils/formatarPreco'
import type { PedidoCriado } from '../enviarPedido'
import type { DadosCheckout } from '../tipos'
import type { LinhaCarrinho } from '../useCarrinho'
import styles from './PedidoConfirmado.module.css'

/** Tudo que a confirmação mostra, congelado no momento da compra (o carrinho é esvaziado depois). */
export interface ReciboPedido {
  pedido: PedidoCriado
  linhas: LinhaCarrinho[]
  totalCentavos: number
  dados: DadosCheckout
}

/** Tela de confirmação da compra: nº do pedido, itens, total, entrega/pagamento e link de acompanhamento. */
export function PedidoConfirmado({ recibo }: { recibo: ReciboPedido }) {
  const { pedido, linhas, totalCentavos, dados } = recibo
  const loja = useConfiguracoesPublicas()
  const caminho = `/pedido/${pedido.trackingToken}`
  const link = `${window.location.origin}${caminho}`
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link)
    } catch {
      // Sem permissão de área de transferência: seleciona o texto para copiar à mão.
      const campo = document.getElementById('link-acompanhamento') as HTMLInputElement | null
      campo?.select()
      return
    }
    setCopiado(true)
    window.setTimeout(() => setCopiado(false), 2200)
  }

  const retirada = dados.entrega === 'RETIRADA'
  const endereco = `${dados.rua}, ${dados.numero}${dados.complemento.trim() ? ` – ${dados.complemento.trim()}` : ''} · ${dados.bairro}, ${dados.cidade}/${dados.uf} · CEP ${dados.cep}`

  return (
    <section className={styles.confirmacao} aria-labelledby="pedido-realizado">
      <header className={styles.topo}>
        <span className={styles.selo}>
          <Icone nome="check" tamanho={28} />
        </span>
        <p className={styles.numero}>Pedido #{pedido.number}</p>
        <h2 id="pedido-realizado" className={styles.titulo} tabIndex={-1}>
          Compra finalizada!
        </h2>
        <p className={styles.apoio}>Enviamos os detalhes e o link de acompanhamento para {dados.email}.</p>
      </header>

      <div className={styles.acompanhar}>
        <label htmlFor="link-acompanhamento">Link para acompanhar o pedido</label>
        <div className={styles.linkLinha}>
          <input id="link-acompanhamento" className={styles.link} readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
          <Button type="button" variante="contorno" tamanho="compacto" onClick={copiar}>
            {copiado ? 'Link copiado' : 'Copiar link'}
          </Button>
        </div>
        <span className={styles.aviso} role="status">
          {copiado ? 'Link copiado para a área de transferência.' : ''}
        </span>
        <Button to={caminho} bloco>
          Acompanhar pedido
          <Icone nome="seta-direita" tamanho={18} />
        </Button>
      </div>

      <div className={styles.detalhes}>
        <h3>Itens do pedido</h3>
        <ul className={styles.itens}>
          {linhas.map((linha) => (
            <li key={linha.id}>
              <span className={styles.itemNome}>
                {linha.unidades}× {nomeCompleto(linha.produto)}
                <small>
                  {[linha.cor.nome, linha.variacao].filter(Boolean).join(' · ')}
                  {linha.personalizacao && ` · personalizado${linha.personalizacao.resumo ? ` (${linha.personalizacao.resumo})` : ''}`}
                </small>
                {linha.personalizacao?.observacoes.trim() && <small>Obs.: {linha.personalizacao.observacoes.trim()}</small>}
              </span>
              <span>{formatarPreco(linha.totalCentavos)}</span>
            </li>
          ))}
        </ul>

        <dl className={styles.valores}>
          <div>
            <dt>Entrega</dt>
            <dd>
              {retirada ? (
                <>
                  Retirada na loja
                  {loja.pickupAddress && <small className={styles.localRetirada}>{loja.pickupAddress}</small>}
                  {loja.pickupHours && <small className={styles.localRetirada}>{loja.pickupHours}</small>}
                </>
              ) : (
                endereco
              )}
            </dd>
          </div>
          <div>
            <dt>Pagamento</dt>
            <dd>{dados.pagamento === 'PIX' ? 'Pix' : 'Cartão'}</dd>
          </div>
          <div className={styles.total}>
            <dt>Total</dt>
            <dd>{formatarPreco(totalCentavos)}</dd>
          </div>
        </dl>
      </div>

      <Button to="/catalogo" variante="fantasma">
        Continuar comprando
      </Button>
    </section>
  )
}
