import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CabecalhoAdmin } from '../../features/admin/components/CabecalhoAdmin'
import { MenuEscolha } from '../../features/admin/components/MenuEscolha'
import { FichaPedido } from '../../features/orders/components/FichaPedido'
import { ListaPedidos } from '../../features/orders/components/ListaPedidos'
import { haQuanto } from '../../features/orders/formatar'
import { codigoPedido, compararStatus, STATUS_PEDIDO } from '../../features/orders/statusPedido'
import type { PedidoResumo, StatusPedido } from '../../features/orders/tipos'
import { usePedidos } from '../../features/orders/usePedidos'
import { useCelular } from '../../lib/useCelular'
import styles from './PedidosPage.module.css'

type FiltroStatus = StatusPedido | 'todos'

const OPCOES_FILTRO: Array<[FiltroStatus, string]> = [
  ['todos', 'Todos os status'],
  ...(Object.keys(STATUS_PEDIDO) as StatusPedido[]).map((s): [FiltroStatus, string] => [s, STATUS_PEDIDO[s].rotulo]),
]

/** Por status; em cada um, o pedido mais recente no topo. */
function ordenar(a: PedidoResumo, b: PedidoResumo) {
  return compararStatus(a, b) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
}

/**
 * Pedidos: lista à esquerda e detalhes do pedido à direita (no celular são duas telas).
 * Busca, filtro e pedido aberto ficam na URL (?busca=&status=&pedido=), então dá para
 * compartilhar o link e o botão "voltar" do navegador funciona.
 */
export default function PedidosPage() {
  const [params, setParams] = useSearchParams()
  const { pedidos, carregando, erro, temDados, primeiraCarga, recarregar } = usePedidos()

  const busca = params.get('busca') ?? ''
  const filtro: FiltroStatus = (params.get('status') ?? '') in STATUS_PEDIDO ? (params.get('status') as StatusPedido) : 'todos'
  const abertoId = params.get('pedido')
  const celular = useCelular()

  // A busca vem antes do status: assim as contagens do menu respeitam o que foi digitado.
  const daBusca = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return pedidos.filter(
        (p) =>
          !termo ||
          p.customer.name.toLowerCase().includes(termo) ||
          codigoPedido(p.number).toLowerCase().includes(termo) ||
          String(p.number).includes(termo),
    )
  }, [pedidos, busca])
  const visiveis = useMemo(
    () => daBusca.filter((p) => filtro === 'todos' || p.status === filtro).sort(ordenar),
    [daBusca, filtro],
  )
  const filtrando = Boolean(busca) || filtro !== 'todos'
  const quantos = (s: FiltroStatus) => daBusca.filter((p) => s === 'todos' || p.status === s).length

  // No computador, sem pedido escolhido, a ficha mostra o primeiro da lista.
  const ativoId = abertoId ?? (celular ? undefined : visiveis[0]?.id)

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
    // No celular, tocar de novo no pedido aberto recolhe.
    if (celular && id === abertoId) novo.delete('pedido')
    else novo.set('pedido', id)
    return `?${novo.toString()}`
  }

  return (
    <>
      <title>Pedidos · Painel Layne</title>
      <CabecalhoAdmin
        titulo="Pedidos"
        subtitulo="Pedidos com pagamento confirmado: cliente, itens, entrega e pagamento."
        // Mudar a busca ou o filtro volta para a lista (no celular, a ficha a esconde).
        busca={{ valor: busca, rotulo: 'Número ou cliente', onMudar: (valor) => atualizar({ busca: valor, pedido: '' }) }}
        acoes={
          <MenuEscolha
            rotulo="Filtrar por status"
            icone="filtro"
            atual={filtro}
            opcoes={OPCOES_FILTRO.map(([v, texto]): [FiltroStatus, string] => [v, `${texto} (${quantos(v)})`])}
            onEscolher={(v) => atualizar({ status: v === 'todos' ? '' : v, pedido: '' })}
          />
        }
      />

      <div className={styles.divisao}>
        <ListaPedidos
          itens={visiveis.map((p) => ({
            id: p.id,
            codigo: codigoPedido(p.number),
            lateral: haQuanto(p.createdAt),
            cliente: p.customer.name,
            status: p.status,
          }))}
          rotulo="Lista de pedidos"
          nome="os pedidos"
          vazio="Nenhum pedido encontrado."
          onLimpar={filtrando ? () => atualizar({ busca: '', status: '', pedido: '' }) : undefined}
          ativoId={ativoId}
          carregando={carregando}
          primeiraCarga={primeiraCarga}
          erro={erro}
          temDados={temDados}
          hrefPedido={hrefPedido}
          onRecarregar={recarregar}
          expansao={
            celular
              ? {
                  id: abertoId,
                  conteudo: abertoId && <FichaPedido id={abertoId} onVoltar={() => atualizar({ pedido: '' }, false)} />,
                }
              : undefined
          }
        />
        {celular ? null : ativoId ? (
          <FichaPedido id={ativoId} onVoltar={() => atualizar({ pedido: '' }, false)} />
        ) : (
          !carregando && !filtrando && <p className={styles.vazio}>Nenhum pedido para mostrar.</p>
        )}
      </div>
    </>
  )
}
