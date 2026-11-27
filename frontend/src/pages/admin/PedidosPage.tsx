import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CabecalhoAdmin } from '../../features/admin/components/CabecalhoAdmin'
import { FichaPedido } from '../../features/orders/components/FichaPedido'
import { FILTRO_SEM_PAGAMENTO, ListaPedidos } from '../../features/orders/components/ListaPedidos'
import { codigoPedido, estaNaFila } from '../../features/orders/statusPedido'
import type { PedidoResumo } from '../../features/orders/tipos'
import { usePedidos } from '../../features/orders/usePedidos'
import { useFocoDaFicha } from '../../lib/foco'
import styles from './PedidosPage.module.css'

/** Em andamento (mais antigo primeiro) → sem pagamento → entregues (mais recente primeiro). */
function grupo(p: PedidoResumo) {
  if (!estaNaFila(p)) return 1
  return p.status === 'ENTREGUE' ? 2 : 0
}

function ordenar(a: PedidoResumo, b: PedidoResumo) {
  const g = grupo(a) - grupo(b)
  if (g) return g
  const dif = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  return grupo(a) === 0 ? dif : -dif
}

/**
 * Pedidos: lista à esquerda e ficha de produção à direita (no celular são duas telas).
 * Busca, filtro e pedido aberto ficam na URL (?busca=&status=&pedido=), então dá para
 * compartilhar o link e o botão "voltar" do navegador funciona.
 */
export default function PedidosPage() {
  const [params, setParams] = useSearchParams()
  const { pedidos, carregando, erro, primeiraCarga, recarregar } = usePedidos()

  const busca = params.get('busca') ?? ''
  const filtro = params.get('status') ?? ''
  const abertoId = params.get('pedido')
  useFocoDaFicha(abertoId)

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return pedidos
      .filter((p) => {
        if (filtro === FILTRO_SEM_PAGAMENTO) return !estaNaFila(p)
        if (filtro) return estaNaFila(p) && p.status === filtro
        return true
      })
      .filter(
        (p) =>
          !termo ||
          p.customer.name.toLowerCase().includes(termo) ||
          codigoPedido(p.number).toLowerCase().includes(termo) ||
          String(p.number).includes(termo),
      )
      .sort(ordenar)
  }, [pedidos, busca, filtro])

  // No computador, sem pedido escolhido, a ficha mostra o primeiro da lista.
  const ativoId = abertoId ?? visiveis[0]?.id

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
    <>
      <title>Pedidos · Painel Layne</title>
      <CabecalhoAdmin titulo="Pedidos" subtitulo="Só pedidos pagos entram na fila. Cada mudança de etapa avisa o cliente." />

      <div className={styles.divisao} data-detalhe={abertoId ? 'aberto' : 'fechado'}>
        <ListaPedidos
          pedidos={visiveis}
          ativoId={ativoId}
          carregando={carregando}
          primeiraCarga={primeiraCarga}
          erro={erro}
          busca={busca}
          filtro={filtro}
          hrefPedido={hrefPedido}
          onBusca={(valor) => atualizar({ busca: valor })}
          onFiltro={(valor) => atualizar({ status: valor })}
          onRecarregar={recarregar}
        />
        {ativoId ? (
          <FichaPedido id={ativoId} onVoltar={() => atualizar({ pedido: '' }, false)} onAlterado={recarregar} />
        ) : (
          !carregando && <p className={styles.vazio}>Nenhum pedido para mostrar.</p>
        )}
      </div>
    </>
  )
}
