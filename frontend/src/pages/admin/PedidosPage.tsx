import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Select } from '@/components/ui/Select'
import { CabecalhoAdmin } from '../../features/admin/components/CabecalhoAdmin'
import { FichaPedido } from '../../features/orders/components/FichaPedido'
import { ListaPedidos } from '../../features/orders/components/ListaPedidos'
import { codigoPedido, STATUS_PEDIDO } from '../../features/orders/statusPedido'
import type { PedidoResumo, StatusPedido } from '../../features/orders/tipos'
import { usePedidos } from '../../features/orders/usePedidos'
import { useFocoDaFicha } from '../../lib/foco'
import styles from './PedidosPage.module.css'

/** Em andamento (mais antigo primeiro) → entregues (mais recente primeiro). */
function grupo(p: PedidoResumo) {
  return p.status === 'ENTREGUE' ? 1 : 0
}

function ordenar(a: PedidoResumo, b: PedidoResumo) {
  const g = grupo(a) - grupo(b)
  if (g) return g
  const dif = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  return grupo(a) === 0 ? dif : -dif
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
  const filtro = params.get('status') ?? ''
  const abertoId = params.get('pedido')
  useFocoDaFicha(abertoId)

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return pedidos
      .filter((p) => !filtro || p.status === filtro)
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
      <CabecalhoAdmin
        titulo="Pedidos"
        subtitulo="Pedidos com pagamento confirmado: cliente, itens, entrega e pagamento."
        // Mudar a busca ou o filtro volta para a lista (no celular, a ficha a esconde).
        busca={{ valor: busca, rotulo: 'Número ou cliente', onMudar: (valor) => atualizar({ busca: valor, pedido: '' }) }}
        acoes={
          <Select
            variante="suave"
            rotulo="Filtrar por status"
            rotuloOculto
            classeCampo={styles.filtro}
            value={filtro}
            onChange={(e) => atualizar({ status: e.target.value, pedido: '' })}
          >
            <option value="">Todos</option>
            {(Object.keys(STATUS_PEDIDO) as StatusPedido[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_PEDIDO[s].rotulo}
              </option>
            ))}
          </Select>
        }
      />

      <div className={styles.divisao} data-detalhe={abertoId ? 'aberto' : 'fechado'}>
        <ListaPedidos
          pedidos={visiveis}
          ativoId={ativoId}
          carregando={carregando}
          primeiraCarga={primeiraCarga}
          erro={erro}
          temDados={temDados}
          hrefPedido={hrefPedido}
          onRecarregar={recarregar}
        />
        {ativoId ? (
          <FichaPedido id={ativoId} onVoltar={() => atualizar({ pedido: '' }, false)} />
        ) : (
          !carregando && <p className={styles.vazio}>Nenhum pedido para mostrar.</p>
        )}
      </div>
    </>
  )
}
