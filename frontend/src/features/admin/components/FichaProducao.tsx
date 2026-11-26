import { useEffect, useState, type CSSProperties } from 'react'
import { Button } from '@/components/ui/Button'
import { Icone } from '@/components/ui/Icone'
import { cn } from '@/lib/utils'
import { tamanhoArquivo } from '../../orders/formatar'
import {
  codigoPedido,
  etapasDoPedido,
  proximoStatus,
  ROTULO_METODO,
  rotuloAcao,
  STATUS_PEDIDO,
} from '../../orders/statusPedido'
import type { ItemPedido, PedidoDetalhe, StatusPedido } from '../../orders/tipos'
import { mudarStatus, usePedido } from '../../orders/usePedidos'
import { baixarArte, obterUrlArte, type FormatoArte } from '../baixarArte'
import type { SituacaoPrazo } from '../prazo'
import styles from './FichaProducao.module.css'

interface FichaProducaoProps {
  id: string
  /** Prazo calculado pela fila (o detalhe do pedido não traz). */
  prazo: SituacaoPrazo | null
  onVoltar: () => void
  /** Chamado depois de mudar o status, para a fila se atualizar. */
  onAlterado: (id: string, status: StatusPedido) => void
}

/** Ficha de produção: arte final, dados da personalização e a próxima etapa (variação 3 do design). */
export function FichaProducao({ id, prazo, onVoltar, onAlterado }: FichaProducaoProps) {
  const { pedido, carregando, erro, recarregar } = usePedido(id)

  return (
    <article className={styles.ficha} aria-live="polite">
      <Button variante="fantasma" tamanho="compacto" className={styles.voltar} onClick={onVoltar}>
        <Icone nome="seta-esquerda" tamanho={18} />
        Voltar à fila
      </Button>

      {carregando && <p className={styles.aviso}>Carregando pedido…</p>}
      {erro && (
        <div className={styles.aviso} role="alert">
          <p>Não foi possível abrir este pedido.</p>
          <Button variante="contorno" tamanho="compacto" onClick={recarregar}>
            Tentar de novo
          </Button>
        </div>
      )}
      {pedido && (
        <Conteudo
          key={pedido.id}
          pedido={pedido}
          prazo={prazo}
          onAlterado={(status) => {
            recarregar()
            onAlterado(pedido.id, status)
          }}
        />
      )}
    </article>
  )
}

function Conteudo({
  pedido,
  prazo,
  onAlterado,
}: {
  pedido: PedidoDetalhe
  prazo: SituacaoPrazo | null
  onAlterado: (status: StatusPedido) => void
}) {
  const [itemAtivo, setItemAtivo] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [falha, setFalha] = useState<string | null>(null)

  const meta = STATUS_PEDIDO[pedido.status]
  const etapas = etapasDoPedido(pedido)
  const atual = etapas.indexOf(pedido.status)
  const proximo = proximoStatus(pedido)
  const acao = rotuloAcao(pedido)
  const pago = pedido.payments.find((p) => p.status === 'PAGO') ?? pedido.payments[0]
  const item = pedido.items[Math.min(itemAtivo, pedido.items.length - 1)]

  async function avancar() {
    if (!proximo) return
    setEnviando(true)
    setFalha(null)
    try {
      await mudarStatus(pedido.id, proximo)
      onAlterado(proximo)
    } catch {
      setFalha('Não foi possível mudar o status. Tente de novo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <header className={styles.cabeca}>
        <div className={styles.titulos}>
          <p className={styles.sobretitulo}>
            Pedido {codigoPedido(pedido.number)}
            {pago && ` · pago via ${ROTULO_METODO[pago.method]}`}
          </p>
          <h2 className={styles.titulo}>{pedido.customer.name}</h2>
          <p className={styles.contato}>
            <a href={`https://wa.me/55${pedido.customer.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">
              {pedido.customer.whatsapp}
            </a>
            {' · '}
            <a href={`mailto:${pedido.customer.email}`}>{pedido.customer.email}</a>
          </p>
        </div>
        <span className={styles.pill} data-chave={meta.chave}>
          {meta.rotulo}
        </span>
      </header>

      <ol className={styles.etapas} aria-label="Etapas do pedido">
        {etapas.map((s, i) => (
          <li
            key={s}
            className={cn(styles.etapa, i <= atual && styles.etapaFeita)}
            style={{ '--cor-etapa': `var(--cor-status-${STATUS_PEDIDO[s].chave})` } as CSSProperties}
            aria-current={i === atual ? 'step' : undefined}
          >
            <span className={styles.barra} aria-hidden="true" />
            <span className={styles.etapaRotulo}>{STATUS_PEDIDO[s].rotulo}</span>
          </li>
        ))}
      </ol>

      {pedido.items.length > 1 && (
        <div className={styles.itens} role="group" aria-label="Itens do pedido">
          {pedido.items.map((it, i) => (
            <button
              key={it.id}
              type="button"
              className={styles.itemChip}
              aria-pressed={i === itemAtivo}
              onClick={() => setItemAtivo(i)}
            >
              {i + 1} · {it.productName} ×{it.quantity}
            </button>
          ))}
        </div>
      )}

      {item ? (
        <div className={styles.colunas}>
          <ArteFinal item={item} numero={pedido.number} />

          <div className={styles.lateral}>
            <Personalizacao item={item} pedido={pedido} prazo={prazo} />

            <section className={cn(styles.card, styles.acaoCard)} aria-label="Próxima etapa">
              {acao && proximo ? (
                <>
                  <Button bloco carregando={enviando} onClick={avancar} className={styles.acaoPrincipal}>
                    {acao}
                  </Button>
                  <p className={styles.acaoAviso}>{pedido.customer.name} recebe um e-mail avisando a mudança.</p>
                  {falha && (
                    <p className={styles.erro} role="alert">
                      {falha}
                    </p>
                  )}
                </>
              ) : pedido.status === 'ENTREGUE' ? (
                <p className={styles.concluido}>Pedido entregue. Saiu da fila.</p>
              ) : (
                <p className={styles.acaoAviso}>O pedido só avança depois do pagamento confirmado.</p>
              )}
            </section>
          </div>
        </div>
      ) : (
        <p className={styles.aviso}>Pedido sem itens.</p>
      )}
    </>
  )
}

function ArteFinal({ item, numero }: { item: ItemPedido; numero: number }) {
  const c = item.customization
  const arteHd = c?.files.find((f) => f.type === 'FINAL_HD')
  const arteMiniatura = c?.files.find((f) => f.type === 'PREVIEW')
  const temDesign = c?.mode === 'EDITOR_2D' && c.designJson != null
  const [baixando, setBaixando] = useState<FormatoArte | null>(null)
  const [erroDownload, setErroDownload] = useState<string | null>(null)
  const [visao, setVisao] = useState<'arte' | 'caneca'>('arte')
  const [preview, setPreview] = useState<{ id: string; url: string } | null>(null)

  const previewId = arteMiniatura?.id
  const previewUrl = preview && preview.id === previewId ? preview.url : null
  useEffect(() => {
    let ativo = true
    if (previewId) {
      obterUrlArte(previewId)
        .then((url) => ativo && setPreview({ id: previewId, url }))
        .catch(() => undefined)
    }
    return () => {
      ativo = false
    }
  }, [previewId])

  async function baixar(formato: FormatoArte) {
    if (!arteHd) return
    setBaixando(formato)
    setErroDownload(null)
    try {
      await baixarArte(arteHd.id, formato, `${codigoPedido(numero)}-${item.id.slice(0, 8)}`)
    } catch (e) {
      setErroDownload(e instanceof Error ? e.message : 'Não foi possível baixar a arte.')
    } finally {
      setBaixando(null)
    }
  }

  function baixarDesign() {
    if (!c?.designJson) return
    const blob = new Blob([JSON.stringify(c.designJson, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${codigoPedido(numero)}-${item.id.slice(0, 8)}-design.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className={cn(styles.card, styles.arteCard)} aria-label="Arte final">
      <div className={styles.cardTopo}>
        <h3 className={styles.cardTitulo}>Arte final</h3>
        <span className={styles.tag}>{c ? (c.mode === 'EDITOR_2D' ? 'Editor 2D' : 'Upload de arte') : 'Sem personalização'}</span>
      </div>

      {previewUrl && (
        <div className={styles.visoes} role="group" aria-label="Como ver a arte">
          <button type="button" className={styles.visao} aria-pressed={visao === 'arte'} onClick={() => setVisao('arte')}>
            Só a arte
          </button>
          <button type="button" className={styles.visao} aria-pressed={visao === 'caneca'} onClick={() => setVisao('caneca')}>
            Na caneca
          </button>
        </div>
      )}

      <div className={styles.palco}>
        {previewUrl && visao === 'arte' ? (
          <img className={styles.previewImagem} src={previewUrl} alt="Arte final enviada pelo cliente" />
        ) : (
        <div className={styles.caneca} role={previewUrl ? 'img' : undefined} aria-label={previewUrl ? 'Arte aplicada na caneca' : undefined} aria-hidden={previewUrl ? undefined : true}>
          <span className={styles.corpo} />
          <span className={styles.alca} />
          <span className={cn(styles.area, previewUrl && styles.areaArte)}>
            {previewUrl ? (
              <img className={styles.arteNaCaneca} src={previewUrl} alt="" />
            ) : c?.text ? (
              <span className={styles.arteTexto}>{c.text}</span>
            ) : (
              <>
                <Icone nome="imagem" tamanho={26} />
                <span className={styles.arteApoio}>{c?.files.length ? 'Arte enviada' : 'Sem arte'}</span>
              </>
            )}
          </span>
        </div>
        )}
      </div>

      <p className={styles.legenda}>
        {previewUrl && visao === 'arte'
          ? 'Arte plana, como o cliente montou.'
          : previewUrl
            ? 'Simulação na caneca. Na peça real a arte dá a volta.'
            : 'Sem preview da arte. Na caneca a arte dá a volta. Área de impressão marcada em rosa.'}
        {arteHd?.width && arteHd.height ? ` Arte final: ${arteHd.width}×${arteHd.height} px · ${tamanhoArquivo(arteHd.sizeBytes)}.` : ''}
      </p>

      <div className={styles.downloads}>
        {(['png', 'jpeg', 'pdf'] as const).map((formato) => (
          <Button
            key={formato}
            variante={formato === 'png' ? 'secundario' : 'contorno'}
            tamanho="compacto"
            className={formato === 'png' ? styles.downloadPrincipal : styles.downloadSecundario}
            disabled={!arteHd || baixando !== null}
            title={arteHd ? undefined : 'A arte final ainda não foi gerada'}
            onClick={() => void baixar(formato)}
          >
            <Icone nome="baixar" tamanho={18} />
            {baixando === formato ? 'Baixando…' : formato === 'png' ? 'Arte em alta (PNG)' : formato.toUpperCase()}
          </Button>
        ))}
        <Button
          variante="contorno"
          tamanho="compacto"
          className={styles.downloadSecundario}
          disabled={!temDesign}
          title={temDesign ? undefined : 'Só pedidos feitos no editor 2D têm o design'}
          onClick={baixarDesign}
        >
          Design (JSON)
        </Button>
      </div>
      {erroDownload && (
        <p className={styles.erroDownload} role="alert">
          {erroDownload}
        </p>
      )}
    </section>
  )
}

function Personalizacao({ item, pedido, prazo }: { item: ItemPedido; pedido: PedidoDetalhe; prazo: SituacaoPrazo | null }) {
  const c = item.customization
  const entrega =
    pedido.deliveryType === 'RETIRADA'
      ? 'Retirada na loja'
      : `Envio${pedido.addressCity ? ` · ${pedido.addressCity}${pedido.addressState ? `/${pedido.addressState}` : ''}` : ''}`
  const aguardando = pedido.status === 'AGUARDANDO_APROVACAO'

  return (
    <section className={styles.card} aria-labelledby={`personalizacao-${item.id}`}>
      <h3 className={styles.cardTitulo} id={`personalizacao-${item.id}`}>
        Personalização
      </h3>
      <dl className={styles.dados}>
        <dt>Produto</dt>
        <dd>
          {item.productName} × {item.quantity}
        </dd>
        {item.variantName && (
          <>
            <dt>Variação</dt>
            <dd>{item.variantName}</dd>
          </>
        )}
        <dt>Texto</dt>
        <dd>{c?.text ? `“${c.text}”` : 'Nenhum'}</dd>
        {c?.positioningNotes && (
          <>
            <dt>Posição</dt>
            <dd>{c.positioningNotes}</dd>
          </>
        )}
        <dt>Entrega</dt>
        <dd>{entrega}</dd>
        <dt>Prazo</dt>
        <dd data-tom={prazo?.tom ?? 'sem'}>{prazo?.rotulo ?? 'Sem prazo'}</dd>
      </dl>

      <div className={styles.observacao}>
        <span className={styles.observacaoRotulo}>Observação do cliente</span>
        <span>{c?.notes || 'Nenhuma observação.'}</span>
      </div>
      {pedido.notes && (
        <div className={styles.observacao}>
          <span className={styles.observacaoRotulo}>Observação do pedido</span>
          <span>{pedido.notes}</span>
        </div>
      )}

      {c?.wantsArtApproval && (
        <p className={styles.aprovacao}>
          <strong>Cliente pediu para aprovar a arte.</strong>{' '}
          {aguardando ? 'Prova enviada — aguardando resposta.' : 'Envie a prova antes de produzir.'}
        </p>
      )}
    </section>
  )
}
