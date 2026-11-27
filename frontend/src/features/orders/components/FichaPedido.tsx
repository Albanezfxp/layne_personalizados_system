import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icone } from '@/components/ui/Icone'
import { CarregandoGota } from '@/components/ui/CarregandoGota'
import { linkWhatsappCliente } from '@/lib/whatsapp'
import { focarNoCelular } from '@/lib/foco'
import { baixarArte, type FormatoArte } from '../../admin/baixarArte'
import { useUrlArte } from '../../admin/useUrlArte'
import { cn } from '@/lib/utils'
import { dataHora, reais, tamanhoArquivo } from '../formatar'
import {
  codigoPedido,
  estaNaFila,
  ORDEM_STATUS,
  proximoStatus,
  ROTULO_METODO,
  ROTULO_PAGAMENTO,
  rotuloAcao,
  STATUS_PEDIDO,
} from '../statusPedido'
import type { ItemPedido, PedidoDetalhe } from '../tipos'
import { mudarStatus, usePedido } from '../usePedidos'
import { PillStatus } from './PillStatus'
import styles from './FichaPedido.module.css'

const CHECKLIST = ['Arte HD baixada', 'Texto conferido', 'Impressão feita', 'Prensa e acabamento', 'Embalado e etiquetado']

/** Marcações da bancada: só neste navegador (o backend ainda não guarda checklist). */
function useChecklist(id: string) {
  const chave = `layne:checklist:${id}`
  const [marcas, setMarcas] = useState<boolean[]>(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(chave) ?? 'null') as boolean[] | null
      if (Array.isArray(salvo) && salvo.length === CHECKLIST.length) return salvo
    } catch {
      /* sem armazenamento: começa vazio */
    }
    return CHECKLIST.map(() => false)
  })

  function alternar(i: number) {
    const novo = marcas.map((m, k) => (k === i ? !m : m))
    setMarcas(novo)
    try {
      localStorage.setItem(chave, JSON.stringify(novo))
    } catch {
      /* ignora */
    }
  }
  return { marcas, alternar }
}

function ItemProducao({ item, numero }: { item: ItemPedido; numero: number }) {
  const c = item.customization
  const arteHd = c?.files.find((f) => f.type === 'FINAL_HD')
  const miniatura = useUrlArte(c?.files.find((f) => f.type === 'PREVIEW')?.id ?? arteHd?.id)
  const [baixando, setBaixando] = useState<FormatoArte | null>(null)
  const [erroDownload, setErroDownload] = useState<string | null>(null)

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

  return (
    <div className={styles.item}>
      <div className={styles.arte}>
        {miniatura.url ? (
          <img className={styles.arteImagem} src={miniatura.url} alt={`Arte de ${item.productName}`} />
        ) : (
          <>
            <Icone nome="imagem" tamanho={28} />
            <span className={styles.arteTexto}>
              {miniatura.falhou ? 'Não foi possível carregar a arte' : (c?.text ?? 'Sem arte')}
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
              <dt>Arte final</dt>
              <dd>
                {arteHd
                  ? `${arteHd.width && arteHd.height ? `${arteHd.width}×${arteHd.height} px · ` : ''}${tamanhoArquivo(arteHd.sizeBytes)}`
                  : 'Ainda não gerada'}
              </dd>
            </>
          ) : (
            <>
              <dt>Personalização</dt>
              <dd>Sem personalização</dd>
            </>
          )}
        </dl>
        {arteHd && (
          <div className={styles.downloads} role="group" aria-label={`Baixar a arte de ${item.productName}`}>
            {(['png', 'jpeg', 'pdf'] as const).map((formato) => (
              <Button
                key={formato}
                variante={formato === 'png' ? 'secundario' : 'contorno'}
                tamanho="compacto"
                disabled={baixando !== null}
                onClick={() => void baixar(formato)}
              >
                <Icone nome="baixar" tamanho={18} />
                {baixando === formato ? 'Baixando…' : formato === 'png' ? 'Baixar arte HD (PNG)' : formato.toUpperCase()}
              </Button>
            ))}
          </div>
        )}
        {erroDownload && (
          <p className={styles.erro} role="alert">
            {erroDownload}
          </p>
        )}
      </div>
    </div>
  )
}

interface FichaPedidoProps {
  id: string
  onVoltar: () => void
  /** Chamado depois de mudar o status, para a lista se atualizar. */
  onAlterado: () => void
}

export function FichaPedido({ id, onVoltar, onAlterado }: FichaPedidoProps) {
  const { pedido, carregando, erro, recarregar } = usePedido(id)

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
          <p>Não foi possível abrir este pedido.</p>
          <Button variante="contorno" tamanho="compacto" onClick={recarregar}>
            Tentar de novo
          </Button>
        </div>
      )}
      {pedido && <Conteudo key={pedido.id} pedido={pedido} onAlterado={() => (recarregar(), onAlterado())} />}
    </article>
  )
}

function Conteudo({ pedido, onAlterado }: { pedido: PedidoDetalhe; onAlterado: () => void }) {
  const [enviando, setEnviando] = useState(false)
  const [falha, setFalha] = useState<string | null>(null)
  const { marcas, alternar } = useChecklist(pedido.id)

  const naFila = estaNaFila(pedido)
  const atual = ORDEM_STATUS.indexOf(pedido.status)
  const proximo = proximoStatus(pedido)
  const acao = rotuloAcao(pedido)
  const metodo = pedido.payments[0]?.method

  async function avancar() {
    if (!proximo) return
    setEnviando(true)
    setFalha(null)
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
          <h2 className={styles.titulo} ref={focarNoCelular} tabIndex={-1}>
            {codigoPedido(pedido.number)} · {pedido.customer.name}
          </h2>
          <p className={styles.apoio}>
            {pedido.deliveryType === 'RETIRADA' ? 'Retirada na loja' : 'Envio'}
            {metodo && ` · ${ROTULO_METODO[metodo]}`} · <strong>{reais(pedido.total)}</strong>
          </p>
        </div>
        <a
          className={styles.whats}
          href={linkWhatsappCliente(pedido.customer.whatsapp)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icone nome="mensagem" tamanho={16} />
          {pedido.customer.whatsapp}
        </a>
      </header>

      {naFila ? (
        <ol className={styles.etapas} aria-label="Etapas do pedido">
          {ORDEM_STATUS.map((s, i) => (
            <li
              key={s}
              className={cn(
                (i < atual || (i === atual && i === ORDEM_STATUS.length - 1)) && styles.feita,
                i === atual && styles.agora,
              )}
              aria-current={i === atual ? 'step' : undefined}
            >
              {STATUS_PEDIDO[s].rotulo}
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.semPagamento}>
          {ROTULO_PAGAMENTO[pedido.paymentStatus]}. O pedido só entra na fila de produção depois do pagamento confirmado.
        </p>
      )}

      <section className={styles.secao} aria-labelledby={`produzir-${pedido.id}`}>
        <h3 className={styles.secaoTitulo} id={`produzir-${pedido.id}`}>
          O que produzir
        </h3>
        {pedido.items.map((item) => (
          <ItemProducao key={item.id} item={item} numero={pedido.number} />
        ))}
        {pedido.notes && (
          <p className={styles.notas}>
            <strong>Observação do pedido:</strong> {pedido.notes}
          </p>
        )}
      </section>

      {naFila && pedido.status !== 'ENTREGUE' && (
        <section className={styles.secao} aria-labelledby={`bancada-${pedido.id}`}>
          <h3 className={styles.secaoTitulo} id={`bancada-${pedido.id}`}>
            Checklist da bancada
          </h3>
          <ul className={styles.checklist}>
            {CHECKLIST.map((texto, i) => (
              <li key={texto}>
                <label className={styles.marca}>
                  <input type="checkbox" checked={marcas[i]} onChange={() => alternar(i)} />
                  <span>{texto}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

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

      {acao && proximo && (
        <footer className={styles.rodape}>
          <Button tamanho="compacto" carregando={enviando} onClick={avancar}>
            {acao}
          </Button>
          <span className={styles.aviso2}>O cliente é avisado por e-mail.</span>
          {falha && (
            <span className={styles.erro} role="alert">
              {falha}
            </span>
          )}
        </footer>
      )}
    </>
  )
}
