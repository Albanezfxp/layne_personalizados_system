import { Button } from '@/components/ui/Button'
import { Icone } from '@/components/ui/Icone'
import { CarregandoGota } from '@/components/ui/CarregandoGota'
import { linkWhatsappCliente } from '@/lib/whatsapp'
import { focarNoCelular } from '@/lib/foco'
import { produtoDoItem } from '../../admin/produtoDoItem'
import { useUrlArte } from '../../admin/useUrlArte'
import { ImagemProduto } from '../../products/components/ImagemProduto'
import { dataHora, reais } from '../formatar'
import { codigoPedido, estaNaFila, ROTULO_METODO, ROTULO_PAGAMENTO, STATUS_PEDIDO } from '../statusPedido'
import type { ItemPedido, PedidoDetalhe } from '../tipos'
import { usePedido } from '../usePedidos'
import { PillStatus } from './PillStatus'
import styles from './FichaPedido.module.css'

function ItemDoPedido({ item }: { item: ItemPedido }) {
  const c = item.customization
  // Só o preview: a arte em alta fica na Fila de produção, único lugar com download.
  const { ref: refArte, url, falhou } = useUrlArte(c?.files.find((f) => f.type === 'PREVIEW')?.id)

  // Item liso: a foto do produto no lugar da arte.
  const original = c ? null : produtoDoItem(item)

  return (
    <div className={styles.item}>
      <div ref={refArte} className={styles.arte}>
        {original ? (
          <div className={styles.produtoOriginal} role="img" aria-label={`${item.productName}, sem personalização`}>
            <ImagemProduto produto={original.produto} cor={original.cor} classNameArte={styles.produtoDesenho} />
          </div>
        ) : url ? (
          <img className={styles.arteImagem} src={url} alt={`Arte de ${item.productName}`} />
        ) : (
          <>
            <Icone nome="imagem" tamanho={28} />
            <span className={styles.arteTexto}>
              {falhou ? 'Não foi possível carregar a arte' : (c ? (c.text ?? 'Sem arte') : 'Sem personalização')}
            </span>
          </>
        )}
      </div>
      <div className={styles.itemCorpo}>
        <strong className={styles.itemTitulo}>
          {item.productName} ×{item.quantity}
        </strong>
        <dl className={styles.spec}>
          {item.variantName && (
            <>
              <dt>Variação</dt>
              <dd>{item.variantName}</dd>
            </>
          )}
          {c ? (
            <>
              <dt>Origem</dt>
              <dd>{c.mode === 'EDITOR_2D' ? 'Editor 2D' : 'Arquivo enviado'}</dd>
              <dt>Texto</dt>
              <dd>{c.text || 'Nenhum'}</dd>
              <dt>Observação</dt>
              <dd>{c.notes || 'Nenhuma'}</dd>
              {c.positioningNotes && (
                <>
                  <dt>Posição</dt>
                  <dd>{c.positioningNotes}</dd>
                </>
              )}
            </>
          ) : (
            <>
              <dt>Personalização</dt>
              <dd>Sem personalização</dd>
            </>
          )}
        </dl>
      </div>
    </div>
  )
}

interface FichaPedidoProps {
  id: string
  onVoltar: () => void
}

export function FichaPedido({ id, onVoltar }: FichaPedidoProps) {
  const { pedido, carregando, atualizando, erro, recarregar } = usePedido(id)

  return (
    <article className={styles.ficha}>
      <p className="sr-only" role="status">
        {pedido ? `Pedido ${codigoPedido(pedido.number)}: ${STATUS_PEDIDO[pedido.status].rotulo}` : ''}
      </p>
      <Button variante="fantasma" tamanho="compacto" className={styles.voltar} onClick={onVoltar}>
        <Icone nome="seta-esquerda" tamanho={18} />
        Voltar à lista
      </Button>

      {carregando && <CarregandoGota texto="Carregando pedido" local="bloco" />}
      {erro && (
        <div className={styles.aviso} role="alert">
          <p>
            {pedido
              ? 'Não foi possível atualizar este pedido. Os dados abaixo podem estar desatualizados.'
              : 'Não foi possível abrir este pedido.'}
          </p>
          <Button variante="contorno" tamanho="compacto" onClick={recarregar}>
            Tentar de novo
          </Button>
        </div>
      )}
      {pedido && (
        <div className={styles.conteudo}>
          {atualizando && <CarregandoGota texto="Atualizando o pedido" local="sobre" />}
          <Conteudo key={pedido.id} pedido={pedido} />
        </div>
      )}
    </article>
  )
}

function Conteudo({ pedido }: { pedido: PedidoDetalhe }) {
  const metodo = pedido.payments[0]?.method

  return (
    <>
      <header className={styles.cabeca}>
        <div className={styles.titulos}>
          <h2 className={styles.titulo} ref={focarNoCelular} tabIndex={-1}>
            {codigoPedido(pedido.number)} · {pedido.customer.name}
          </h2>
          <p className={styles.apoio}>
            {pedido.deliveryType === 'RETIRADA' ? 'Retirada na loja' : 'Envio'}
            {metodo && ` · ${ROTULO_METODO[metodo]}`} · <strong>{reais(pedido.total)}</strong>
          </p>
        </div>
        <div className={styles.acoes}>
          <a
            className={styles.whats}
            href={linkWhatsappCliente(pedido.customer.whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icone nome="mensagem" tamanho={16} />
            {pedido.customer.whatsapp}
          </a>
          {estaNaFila(pedido) && (
            <Button to={`/admin/producao?pedido=${pedido.id}`} variante="secundario" tamanho="compacto">
              Abrir na fila de produção
            </Button>
          )}
        </div>
      </header>

      <div className={styles.situacao}>
        <PillStatus status={pedido.status} />
        {!estaNaFila(pedido) && <p className={styles.semPagamento}>{ROTULO_PAGAMENTO[pedido.paymentStatus]}</p>}
      </div>

      <section className={styles.secao} aria-labelledby={`itens-${pedido.id}`}>
        <h3 className={styles.secaoTitulo} id={`itens-${pedido.id}`}>
          Itens do pedido
        </h3>
        {pedido.items.map((item) => (
          <ItemDoPedido key={item.id} item={item} />
        ))}
        {pedido.notes && (
          <p className={styles.notas}>
            <strong>Observação do pedido:</strong> {pedido.notes}
          </p>
        )}
      </section>

      {pedido.statusHistory.length > 0 && (
        <section className={styles.secao} aria-labelledby={`historico-${pedido.id}`}>
          <h3 className={styles.secaoTitulo} id={`historico-${pedido.id}`}>
            Histórico
          </h3>
          <ul className={styles.historico}>
            {[...pedido.statusHistory].reverse().map((h) => (
              <li key={h.id}>
                <PillStatus status={h.toStatus} />
                <span>
                  {dataHora(h.createdAt)} · {h.changedBy ?? 'Sistema'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
