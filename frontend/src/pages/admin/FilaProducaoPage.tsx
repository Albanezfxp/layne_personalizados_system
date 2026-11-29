import { useContext, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { CarregandoGota } from '../../components/ui/CarregandoGota'
import { FichaProducao } from '../../features/admin/components/FichaProducao'
import { NovidadesFilaContext } from '../../features/admin/NovidadesFilaContext'
import { situacaoPrazo } from '../../features/admin/prazo'
import { STATUS_PEDIDO } from '../../features/orders/statusPedido'
import type { PedidoFila } from '../../features/admin/tipos'
import { useFilaProducao } from '../../features/admin/useFilaProducao'
import { useFocoDaFicha } from '../../lib/foco'
import { useLimiteDeItens } from '../../lib/useLimiteDeItens'
import styles from './FilaProducaoPage.module.css'

const ENTREGA = { RETIRADA: 'Retirada', ENTREGA: 'Envio' } as const

/** "#LAY-1058" (formato da API do painel) vira "LAY-1058", igual à tela de Pedidos. */
const codigo = (p: PedidoFila) => p.numero.replace(/^#/, '')

/**
 * Fila de produção: lista dos pedidos pagos em aberto à esquerda e a ficha de
 * produção à direita (no celular são duas telas). Busca e pedido aberto ficam na URL
 * (?busca=&pedido=), então o link pode ser compartilhado e o "voltar" funciona.
 */
export default function FilaProducaoPage() {
  const [params, setParams] = useSearchParams()
  const { pedidos, carregando, atualizando, erro, temDados, primeiraCarga, recarregar } = useFilaProducao()
  const idBusca = useId()

  const busca = params.get('busca') ?? ''
  const abertoId = params.get('pedido')
  useFocoDaFicha(abertoId)

  // Pedidos que chegaram desde a última vez na tela: piscam uma vez e o aviso do menu some.
  const { vistos, marcarComoVistos } = useContext(NovidadesFilaContext)
  const [piscando, setPiscando] = useState<ReadonlySet<string>>(new Set())
  const chegaram = pedidos.filter((p) => vistos && !vistos.has(p.id) && !piscando.has(p.id))
  if (chegaram.length > 0) setPiscando(new Set([...piscando, ...chegaram.map((p) => p.id)]))

  useEffect(() => {
    // Só o que a API acabou de confirmar conta como visto, não a fila guardada.
    if (!carregando && !atualizando && !erro) marcarComoVistos(pedidos.map((p) => p.id))
  }, [pedidos, carregando, atualizando, erro, marcarComoVistos])

  // A fila é do mais antigo para o mais novo: o recém-chegado costuma estar fora da área visível.
  const listaRef = useRef<HTMLUListElement>(null)
  useLimiteDeItens(listaRef)
  useEffect(() => {
    listaRef.current?.querySelector('[data-novo]')?.scrollIntoView({ block: 'nearest' })
  }, [piscando])

  function encerrarFlash(id: string) {
    setPiscando((atual) => new Set([...atual].filter((i) => i !== id)))
  }

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return pedidos
    return pedidos.filter(
      (p) =>
        p.cliente.toLowerCase().includes(termo) ||
        p.numero.toLowerCase().includes(termo) ||
        p.produto.toLowerCase().includes(termo),
    )
  }, [pedidos, busca])

  // No computador, sem pedido escolhido, a ficha mostra o mais antigo da fila.
  const ativoId = abertoId ?? visiveis[0]?.id
  const ativo = pedidos.find((p) => p.id === ativoId)

  function atualizar(mudancas: Record<string, string>, substituir = true, naHora = false) {
    const novo = new URLSearchParams(params)
    for (const [chave, valor] of Object.entries(mudancas)) {
      if (valor) novo.set(chave, valor)
      else novo.delete(chave)
    }
    setParams(novo, { replace: substituir, flushSync: naHora })
  }

  const hrefPedido = (id: string) => {
    const novo = new URLSearchParams(params)
    novo.set('pedido', id)
    return `?${novo.toString()}`
  }

  return (
    <div className={styles.pagina} data-detalhe={abertoId ? 'aberto' : 'fechado'}>
      <title>Fila de produção · Painel Layne</title>

      <aside className={styles.lista} aria-label="Pedidos na fila">
        <div className={styles.topo}>
          <div className={styles.titulos}>
            <h1 className={styles.titulo}>Fila de produção</h1>
            {temDados && <span className={styles.total}>{pedidos.length} em aberto</span>}
          </div>
          <label htmlFor={idBusca} className="sr-only">
            Buscar pedido
          </label>
          <div className={styles.busca}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              id={idBusca}
              type="search"
              placeholder="Buscar pedido"
              value={busca}
              onChange={(e) => atualizar({ busca: e.target.value })}
              autoComplete="off"
            />
          </div>
        </div>

        {carregando && <CarregandoGota texto="Carregando a fila" local={primeiraCarga ? undefined : 'bloco'} />}
        {erro && (
          <div className={styles.aviso} role="alert">
            <p>
              {temDados
                ? 'Não foi possível atualizar a fila. A lista abaixo pode estar desatualizada.'
                : 'Não foi possível carregar a fila.'}
            </p>
            <Button variante="contorno" tamanho="compacto" onClick={recarregar}>
              Tentar de novo
            </Button>
          </div>
        )}
        {!carregando && !erro && visiveis.length === 0 && (
          <p className={styles.aviso}>{busca ? 'Nenhum pedido encontrado.' : 'Nenhum pedido pago em aberto.'}</p>
        )}

        <div className={styles.area}>
          {atualizando && <CarregandoGota texto="Atualizando a fila" local={visiveis.length ? 'sobre' : 'bloco'} />}
          <ul ref={listaRef} className={`${styles.itens} rolagem`}>
            {visiveis.map((p) => {
              const meta = STATUS_PEDIDO[p.status]
              const prazo = situacaoPrazo(p.prazo)
              return (
                <li key={p.id}>
                  <Link
                    to={hrefPedido(p.id)}
                    className={styles.item}
                    aria-current={p.id === ativoId ? 'true' : undefined}
                    style={{ '--cor-item': `var(--cor-status-${meta.chave})` } as CSSProperties}
                    data-novo={piscando.has(p.id) || undefined}
                    onAnimationEnd={() => encerrarFlash(p.id)}
                  >
                    <span className={styles.faixa} aria-hidden="true" />
                    <span className={styles.corpo}>
                      <span className={styles.linha}>
                        <strong className={styles.codigo}>{codigo(p)}</strong>
                        <span className={styles.prazo} data-tom={prazo.tom}>
                          {prazo.rotulo}
                        </span>
                      </span>
                      <span className={styles.cliente}>{p.cliente}</span>
                      <span className={styles.apoio}>
                        {p.produto} × {p.quantidade} · {ENTREGA[p.entrega]} · {meta.rotulo}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </aside>

      {ativoId ? (
        <FichaProducao
          key={ativoId}
          id={ativoId}
          prazo={ativo ? situacaoPrazo(ativo.prazo) : null}
          onVoltar={() => atualizar({ pedido: '' }, false)}
          // Fixa o pedido na URL antes da mudança: se ele sair da fila (entregue), a ficha continua aberta.
          // `naHora`: precisa valer antes de a resposta tirar o pedido da lista.
          onAntesDeAlterar={(id) => {
            if (!abertoId) atualizar({ pedido: id }, true, true)
          }}
          onAlterado={recarregar}
        />
      ) : (
        !carregando &&
        !erro &&
        pedidos.length === 0 && (
          <div className={styles.vazio}>
            <h2 className={styles.vazioTitulo}>Fila zerada</h2>
            <p>Nenhum pedido pago esperando produção.</p>
          </div>
        )
      )}
    </div>
  )
}
