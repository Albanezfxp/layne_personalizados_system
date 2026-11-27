import { useId, useMemo, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { CarregandoGota } from '../../components/ui/CarregandoGota'
import { FichaProducao } from '../../features/admin/components/FichaProducao'
import { situacaoPrazo } from '../../features/admin/prazo'
import { STATUS_PEDIDO } from '../../features/orders/statusPedido'
import type { PedidoFila } from '../../features/admin/tipos'
import { useFilaProducao } from '../../features/admin/useFilaProducao'
import { useFocoDaFicha } from '../../lib/foco'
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
  const { pedidos, carregando, erro, primeiraCarga, recarregar } = useFilaProducao()
  const idBusca = useId()

  const busca = params.get('busca') ?? ''
  const abertoId = params.get('pedido')
  useFocoDaFicha(abertoId)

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

  function atualizar(mudancas: Record<string, string>, substituir = true) {
    const novo = new URLSearchParams(params)
    for (const [chave, valor] of Object.entries(mudancas)) {
      if (valor) novo.set(chave, valor)
      else novo.delete(chave)
    }
    setParams(novo, { replace: substituir })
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
            {!carregando && !erro && <span className={styles.total}>{pedidos.length} em aberto</span>}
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
            <p>Não foi possível carregar a fila.</p>
            <Button variante="contorno" tamanho="compacto" onClick={recarregar}>
              Tentar de novo
            </Button>
          </div>
        )}
        {!carregando && !erro && visiveis.length === 0 && (
          <p className={styles.aviso}>{busca ? 'Nenhum pedido encontrado.' : 'Nenhum pedido pago em aberto.'}</p>
        )}

        <ul className={styles.itens}>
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
      </aside>

      {ativoId ? (
        <FichaProducao
          key={ativoId}
          id={ativoId}
          prazo={ativo ? situacaoPrazo(ativo.prazo) : null}
          onVoltar={() => atualizar({ pedido: '' }, false)}
          onAlterado={(id) => {
            // Fixa o pedido na URL: se ele sair da fila (entregue), a ficha continua aberta.
            atualizar({ pedido: id })
            recarregar()
          }}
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
