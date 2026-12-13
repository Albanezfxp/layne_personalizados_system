import { useState, type CSSProperties } from 'react'
import { Button } from '@/components/ui/Button'
import { Icone } from '@/components/ui/Icone'
import { CarregandoGota } from '@/components/ui/CarregandoGota'
import { focarNoCelular } from '@/lib/foco'
import { linkWhatsappCliente } from '@/lib/whatsapp'
import { cn } from '@/lib/utils'
import { tamanhoArquivo } from '../../orders/formatar'
import { ImagemProduto } from '../../products/components/ImagemProduto'
import {
  codigoPedido,
  estaNaFila,
  ORDEM_STATUS,
  proximoStatus,
  ROTULO_METODO,
  rotuloAcao,
  STATUS_PEDIDO,
} from '../../orders/statusPedido'
import type { ItemPedido, PedidoDetalhe } from '../../orders/tipos'
import { mudarStatus, usePedido } from '../../orders/usePedidos'
import { baixarArte, baixarFolhaImpressao, baixarOriginal, type FormatoArte } from '../baixarArte'
import { escolherFolha, lerImpressao } from '../folhaImpressao'
import { produtoDoItem } from '../produtoDoItem'
import { vistasNaCaneca } from '../simulacaoCaneca'
import { useUrlArte } from '../useUrlArte'
import { TempoDoPedido } from '../../orders/components/TempoDoPedido'
import { enderecoDeEntrega } from '../../orders/endereco'
import styles from './FichaProducao.module.css'

interface FichaProducaoProps {
  id: string
  onVoltar: () => void
  /** Chamado ao pedir a mudança de status, antes da resposta. */
  onAntesDeAlterar: (id: string) => void
  /** Chamado depois de mudar o status, para a fila se atualizar. */
  onAlterado: () => void
}

/**
 * Ficha de produção: arte final, dados da personalização e a próxima etapa (variação 3 do design).
 * Item sem personalização mostra só o produto, sem arte nem downloads.
 */
export function FichaProducao({ id, onVoltar, onAntesDeAlterar, onAlterado }: FichaProducaoProps) {
  const { pedido, carregando, atualizando, erro, recarregar } = usePedido(id)

  return (
    <article className={styles.ficha}>
      <p className="sr-only" role="status">
        {pedido ? `Pedido ${codigoPedido(pedido.number)}: ${STATUS_PEDIDO[pedido.status].rotulo}` : ''}
      </p>
      <Button variante="fantasma" tamanho="compacto" className={styles.voltar} onClick={onVoltar}>
        <Icone nome="seta-esquerda" tamanho={18} />
        Voltar à fila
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
          <Conteudo
            key={pedido.id}
            pedido={pedido}
            onAntesDeAlterar={() => onAntesDeAlterar(pedido.id)}
            onAlterado={() => {
              recarregar()
              onAlterado()
            }}
          />
        </div>
      )}
    </article>
  )
}

function Conteudo({
  pedido,
  onAntesDeAlterar,
  onAlterado,
}: {
  pedido: PedidoDetalhe
  onAntesDeAlterar: () => void
  onAlterado: () => void
}) {
  const [itemAtivo, setItemAtivo] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [falha, setFalha] = useState<string | null>(null)

  const meta = STATUS_PEDIDO[pedido.status]
  const atual = ORDEM_STATUS.indexOf(pedido.status)
  const proximo = proximoStatus(pedido)
  const acao = rotuloAcao(pedido)
  const pago = pedido.payments.find((p) => p.status === 'PAGO') ?? pedido.payments[0]
  const item = pedido.items[Math.min(itemAtivo, pedido.items.length - 1)]
  // Arquivos de produção só depois de "Iniciar produção" (e nunca sem pagamento).
  const producaoIniciada = estaNaFila(pedido) && pedido.status !== 'RECEBIDO'

  async function avancar() {
    if (!proximo) return
    setEnviando(true)
    setFalha(null)
    onAntesDeAlterar()
    try {
      await mudarStatus(pedido.id, proximo)
      onAlterado()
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
          <h2 className={styles.titulo} ref={focarNoCelular} tabIndex={-1}>
            {pedido.customer.name}
          </h2>
          <p className={styles.contato}>
            <a href={linkWhatsappCliente(pedido.customer.whatsapp)} target="_blank" rel="noopener noreferrer">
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
        {ORDEM_STATUS.map((s, i) => (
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
          <ArteFinal item={item} numero={pedido.number} producaoIniciada={producaoIniciada} />

          <div className={styles.lateral}>
            <Personalizacao item={item} pedido={pedido} />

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

const ROTULO_TECNICA = { SUBLIMACAO: 'Sublimação', DTF: 'DTF', LASER: 'Laser' } as const
const ROTULO_LADO = { frente: 'Frente', verso: 'Verso' } as const
const cm = (mm: number) => String(mm / 10).replace('.', ',')

function ArteFinal({
  item,
  numero,
  producaoIniciada,
}: {
  item: ItemPedido
  numero: number
  producaoIniciada: boolean
}) {
  const c = item.customization
  const arteHd = c?.files.find((f) => f.type === 'FINAL_HD')
  const arteMiniatura = c?.files.find((f) => f.type === 'PREVIEW')
  const originais = c?.files.filter((f) => f.type === 'ORIGINAL') ?? []
  const impressao = lerImpressao(c?.designJson)
  const copias = impressao ? item.quantity * impressao.pecas : 0
  const folha = impressao ? escolherFolha(impressao.larguraMm, impressao.alturaMm, copias) : null
  const temDesign = c?.mode === 'EDITOR_2D' && c.designJson != null
  const [baixando, setBaixando] = useState<string | null>(null)
  const [espelharAvulsa, setEspelharAvulsa] = useState(false)
  const [laser, setLaser] = useState(false)
  const [erroDownload, setErroDownload] = useState<string | null>(null)
  const [visao, setVisao] = useState<'arte' | 'caneca'>('arte')
  const [ladoEscolhido, setLadoEscolhido] = useState<'frente' | 'verso'>('frente')
  const { ref: refPalco, url: previewUrl, falhou: previewFalhou } = useUrlArte(arteMiniatura?.id)
  // Sem arte nem texto não há o que simular: mostra o produto como ele é vendido.
  const original = !c || (c.files.length === 0 && !c.text) ? produtoDoItem(item) : null
  const produto = produtoDoItem(item)?.produto
  const vistas = temDesign && impressao && produto ? vistasNaCaneca(produto, impressao, c?.designJson) : null
  const vista = vistas?.find((v) => v.lado === ladoEscolhido) ?? vistas?.[0]
  // Arte do editor fora de caneca não tem o que simular; upload avulso continua com a simulação.
  const temSimulacao = !temDesign || !impressao || vistas !== null
  const naCaneca = temSimulacao && visao === 'caneca'

  const nomeBase = `${codigoPedido(numero)}-${item.id.slice(0, 8)}`

  async function executar(chave: string, tarefa: () => Promise<void>) {
    setBaixando(chave)
    setErroDownload(null)
    try {
      await tarefa()
    } catch (e) {
      setErroDownload(e instanceof Error ? e.message : 'Não foi possível baixar a arte.')
    } finally {
      setBaixando(null)
    }
  }

  function baixar(formato: FormatoArte) {
    if (!arteHd) return
    void executar(formato, () => baixarArte(arteHd.id, formato, nomeBase, espelharAvulsa))
  }

  function baixarParaImpressora() {
    if (!arteHd || !impressao || !folha) return
    void executar('impressora', () =>
      baixarFolhaImpressao(arteHd.id, {
        impressao,
        folha,
        copias,
        monocromatico: laser,
        legenda: `${codigoPedido(numero)} · ${item.productName} · ${copias} un.`,
        nomeBase,
      }),
    )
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
    <section className={cn(styles.card, styles.arteCard)} aria-label={c ? 'Arte final' : 'Produto'}>
      <div className={styles.cardTopo}>
        <h3 className={styles.cardTitulo}>{c ? 'Arte final' : 'Produto'}</h3>
        <span className={styles.tag}>{c ? (c.mode === 'EDITOR_2D' ? 'Editor 2D' : 'Upload de arte') : 'Sem personalização'}</span>
      </div>

      {/* Já aparece enquanto o preview carrega, para o palco não pular. */}
      {arteMiniatura && !previewFalhou && temSimulacao && (
        <div className={styles.controles}>
          <div className={styles.visoes} role="group" aria-label="Como ver a arte">
            <button type="button" className={styles.visao} aria-pressed={!naCaneca} onClick={() => setVisao('arte')}>
              Só a arte
            </button>
            <button type="button" className={styles.visao} aria-pressed={naCaneca} onClick={() => setVisao('caneca')}>
              Na caneca
            </button>
          </div>
          {naCaneca && vistas && vistas.length > 1 && (
            <div className={styles.visoes} role="group" aria-label="Lado da caneca">
              {vistas.map((v) => (
                <button
                  key={v.lado}
                  type="button"
                  className={styles.visao}
                  aria-pressed={v === vista}
                  onClick={() => setLadoEscolhido(v.lado)}
                >
                  {ROTULO_LADO[v.lado]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div ref={refPalco} className={styles.palco}>
        {original ? (
          <div className={styles.produtoOriginal} role="img" aria-label={`${item.productName}, sem personalização`}>
            <ImagemProduto produto={original.produto} cor={original.cor} classNameArte={styles.produtoDesenho} prioridade />
          </div>
        ) : !c ? (
          <Icone nome="imagem" tamanho={32} />
        ) : previewUrl && !naCaneca ? (
          <img className={styles.previewImagem} src={previewUrl} alt="Arte final enviada pelo cliente" />
        ) : (
        <div
          className={styles.caneca}
          data-lado={vista?.lado}
          role={previewUrl ? 'img' : undefined}
          aria-label={
            previewUrl
              ? `Arte aplicada na caneca${vista ? `, ${ROTULO_LADO[vista.lado].toLowerCase()}` : ''}`
              : undefined
          }
          aria-hidden={previewUrl ? undefined : true}
        >
          <span className={styles.corpo} />
          <span className={styles.alca} />
          <span
            className={cn(styles.area, previewUrl && styles.areaArte, previewUrl && vista && styles.areaRecorte)}
            style={previewUrl && vista ? ({ '--proporcao': vista.proporcao } as CSSProperties) : undefined}
          >
            {previewUrl && vista ? (
              <img
                className={styles.arteRecortada}
                src={previewUrl}
                alt=""
                style={{
                  width: `${100 / vista.fracao}%`,
                  left: `${(0.5 - vista.centro / vista.fracao) * 100}%`,
                }}
              />
            ) : previewUrl ? (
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
        {original
          ? 'Foto do produto original, sem personalização.'
          : !c
          ? 'Item sem personalização. Este produto não tem imagem no catálogo.'
          : previewUrl && !naCaneca
          ? 'Arte plana, como o cliente montou.'
          : previewUrl && vista
          ? `Simulação aproximada: ${ROTULO_LADO[vista.lado].toLowerCase()} da caneca.`
          : previewUrl
            ? 'Simulação na caneca. Na peça real a arte dá a volta.'
            : 'Sem preview da arte. Na caneca a arte dá a volta. Área de impressão marcada em rosa.'}
        {arteHd?.width && arteHd.height ? ` Arte final: ${arteHd.width}×${arteHd.height} px · ${tamanhoArquivo(arteHd.sizeBytes)}.` : ''}
      </p>

      {!c ? null : producaoIniciada ? (
        <>
          {impressao && (
            <div className={styles.impressora}>
              <p className={styles.impressoraMedida}>
                <strong>
                  {cm(impressao.larguraMm)} × {cm(impressao.alturaMm)} cm
                </strong>{' '}
                · {ROTULO_TECNICA[impressao.tecnica]} · {copias} {copias === 1 ? 'impressão' : 'impressões'}
                {impressao.espelhar && !laser ? ' · espelhado' : ''}
              </p>
              {folha ? (
                <p className={styles.legenda}>
                  Folha {folha.papel} {folha.paisagem ? 'deitada' : 'em pé'}, {folha.paginas}{' '}
                  {folha.paginas === 1 ? 'página' : 'páginas'}. Imprima em tamanho real (100%).
                </p>
              ) : (
                <p className={styles.erroDownload}>
                  Essa medida não cabe em A3. Baixe a arte avulsa e imprima em bobina ou dividida.
                </p>
              )}
              <label className={styles.opcaoImpressao}>
                <input type="checkbox" checked={laser} onChange={(e) => setLaser(e.target.checked)} />
                Gravação a laser (preto puro, sem espelhar)
              </label>
              <Button
                variante="secundario"
                tamanho="compacto"
                className={styles.botaoImpressora}
                disabled={!arteHd || !folha || baixando !== null}
                onClick={baixarParaImpressora}
              >
                <Icone nome="baixar" tamanho={18} />
                {baixando === 'impressora' ? 'Montando a folha…' : 'Arquivo para impressora (PDF)'}
              </Button>
            </div>
          )}

          {!impressao && (
            <Button
              variante="secundario"
              tamanho="compacto"
              disabled={!arteHd || baixando !== null}
              title={arteHd ? undefined : 'A arte final ainda não foi gerada'}
              onClick={() => baixar('png')}
            >
              <Icone nome="baixar" tamanho={18} />
              {baixando === 'png' ? 'Baixando…' : 'Arte em alta (PNG)'}
            </Button>
          )}

          <details className={styles.outros}>
            <summary>Outros formatos</summary>
          <label className={styles.opcaoImpressao}>
            <input type="checkbox" checked={espelharAvulsa} onChange={(e) => setEspelharAvulsa(e.target.checked)} />
            Espelhar a arte avulsa
          </label>
          <div className={styles.downloads}>
            {(['png', 'jpeg', 'pdf'] as const).filter((f) => f !== 'png' || impressao).map((formato) => (
              <Button
                key={formato}
                variante="contorno"
                tamanho="compacto"
                className={styles.downloadSecundario}
                disabled={!arteHd || baixando !== null}
                title={arteHd ? undefined : 'A arte final ainda não foi gerada'}
                onClick={() => baixar(formato)}
              >
                <Icone nome="baixar" tamanho={18} />
                {baixando === formato ? 'Baixando…' : formato === 'png' ? 'Arte em alta (PNG)' : formato.toUpperCase()}
              </Button>
            ))}
            {originais.map((original, i) => {
              const formato = original.mimeType === 'image/jpeg' ? 'jpg' : 'png'
              const rotulo = originais.length > 1 ? `Imagem do cliente ${i + 1}` : 'Imagem do cliente'
              return (
                <Button
                  key={original.id}
                  variante="contorno"
                  tamanho="compacto"
                  className={styles.downloadSecundario}
                  disabled={baixando !== null}
                  onClick={() =>
                    void executar(original.id, () => baixarOriginal(original.id, `${nomeBase}-cliente-${i + 1}.${formato}`))
                  }
                >
                  <Icone nome="imagem" tamanho={18} />
                  {baixando === original.id ? 'Baixando…' : rotulo}
                </Button>
              )
            })}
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
          </details>
          {erroDownload && (
            <p className={styles.erroDownload} role="alert">
              {erroDownload}
            </p>
          )}
        </>
      ) : (
        <p className={styles.bloqueio}>Os downloads aparecem depois de iniciar a produção.</p>
      )}
    </section>
  )
}

function Personalizacao({ item, pedido }: { item: ItemPedido; pedido: PedidoDetalhe }) {
  const c = item.customization
  const entrega =
    pedido.deliveryType === 'RETIRADA'
      ? 'Retirada na loja'
      : ['Envio', enderecoDeEntrega(pedido)].filter(Boolean).join(' · ')

  return (
    <section className={styles.card} aria-labelledby={`personalizacao-${item.id}`}>
      <h3 className={styles.cardTitulo} id={`personalizacao-${item.id}`}>
        {c ? 'Personalização' : 'Dados do item'}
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
        {c && (
          <>
            <dt>Texto</dt>
            <dd>{c.text ? `“${c.text}”` : 'Nenhum'}</dd>
          </>
        )}
        {c?.positioningNotes && (
          <>
            <dt>Posição</dt>
            <dd>{c.positioningNotes}</dd>
          </>
        )}
        <dt>Entrega</dt>
        <dd>{entrega}</dd>
        <dt>Pedido feito</dt>
        <dd>
          <TempoDoPedido iso={pedido.createdAt} />
        </dd>
      </dl>

      {c && (
        <div className={styles.observacao}>
          <span className={styles.observacaoRotulo}>Observação do cliente</span>
          <span>{c.notes || 'Nenhuma observação.'}</span>
        </div>
      )}
      {pedido.notes && (
        <div className={styles.observacao}>
          <span className={styles.observacaoRotulo}>Observação do pedido</span>
          <span>{pedido.notes}</span>
        </div>
      )}
    </section>
  )
}
