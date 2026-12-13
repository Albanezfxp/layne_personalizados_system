import { useContext, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AvisoFlutuante } from '../../components/ui/AvisoFlutuante'
import { CabecalhoAdmin } from '../../features/admin/components/CabecalhoAdmin'
import { FichaProducao } from '../../features/admin/components/FichaProducao'
import { MenuEscolha } from '../../features/admin/components/MenuEscolha'
import { NovidadesFilaContext } from '../../features/admin/NovidadesFilaContext'
import { ListaPedidos } from '../../features/orders/components/ListaPedidos'
import { TempoDoPedido } from '../../features/orders/components/TempoDoPedido'
import { ordenarFila } from '../../features/orders/statusPedido'
import type { PedidoFila } from '../../features/admin/tipos'
import { useFilaProducao } from '../../features/admin/useFilaProducao'
import { useFocoDaFicha } from '../../lib/foco'
import type { Aviso } from '../../features/products/useCarrinhoDemo'
import styles from './FilaProducaoPage.module.css'

const ENTREGA = { RETIRADA: 'Retirada', ENTREGA: 'Envio' } as const

/** "#LAY-1058" (formato da API do painel) vira "LAY-1058", igual à tela de Pedidos. */
const codigo = (p: PedidoFila) => p.numero.replace(/^#/, '')

const SEGUNDOS_AVISO = 8

const FILTROS = {
  todos: { rotulo: 'Todos os status', filtrar: () => true },
  RECEBIDO: { rotulo: 'Recebido', filtrar: (p: PedidoFila) => p.status === 'RECEBIDO' },
  EM_PRODUCAO: { rotulo: 'Em produção', filtrar: (p: PedidoFila) => p.status === 'EM_PRODUCAO' },
  PRONTO: { rotulo: 'Pronto', filtrar: (p: PedidoFila) => p.status === 'PRONTO' },
}
type Filtro = keyof typeof FILTROS

/** Urgência, para o selo "Próximo": o prazo mais próximo primeiro, sem prazo no fim; empate fica com o mais antigo. */
function porPrazo(a: PedidoFila, b: PedidoFila) {
  return (a.prazo ?? '9999-99-99').localeCompare(b.prazo ?? '9999-99-99')
}

/** Texto do aviso de pedidos novos; `novos` vem do mais recente para o mais antigo. */
function textoDoAviso(novos: PedidoFila[]) {
  const descricao = (p: PedidoFila) => `${p.produto} × ${p.quantidade} (${codigo(p)})`
  if (novos.length === 1) return `Novo pedido na fila: ${descricao(novos[0])}`
  const resto = novos.length - 2
  const lista = novos.slice(0, 2).map(descricao).join(', ')
  return `${novos.length} novos pedidos na fila: ${lista}${resto > 0 ? ` e mais ${resto}` : ''}`
}

/**
 * Fila de produção: lista dos pedidos pagos em aberto à esquerda e a ficha de
 * produção à direita (no celular são duas telas). Busca e pedido aberto ficam na URL
 * (?busca=&pedido=), então o link pode ser compartilhado e o "voltar" funciona.
 */
export default function FilaProducaoPage() {
  const [params, setParams] = useSearchParams()
  const { pedidos, carregando, atualizando, erro, temDados, primeiraCarga, recarregar } = useFilaProducao()

  const busca = params.get('busca') ?? ''
  const filtro: Filtro = (params.get('status') ?? '') in FILTROS ? (params.get('status') as Filtro) : 'todos'
  const abertoId = params.get('pedido')
  useFocoDaFicha(abertoId)

  // Pedidos que chegaram desde a última vez na tela: piscam uma vez e o aviso do menu some.
  const { vistos, marcarComoVistos } = useContext(NovidadesFilaContext)
  const [piscando, setPiscando] = useState<ReadonlySet<string>>(new Set())
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const chegaram = pedidos.filter((p) => vistos && !vistos.has(p.id) && !piscando.has(p.id))
  if (chegaram.length > 0) {
    setPiscando(new Set([...piscando, ...chegaram.map((p) => p.id)]))
    // A API manda do mais antigo para o mais novo; o aviso começa pelo mais recente.
    const maisRecentesPrimeiro = [...chegaram].reverse()
    setAviso({
      id: Date.now(),
      texto: textoDoAviso(maisRecentesPrimeiro),
      tom: 'info',
      acao: { rotulo: 'Abrir', executar: () => abrirPedido(maisRecentesPrimeiro[0].id) },
    })
  }

  useEffect(() => {
    if (!aviso) return
    const espera = setTimeout(() => setAviso(null), SEGUNDOS_AVISO * 1000)
    return () => clearTimeout(espera)
  }, [aviso])

  useEffect(() => {
    // Só o que a API acabou de confirmar conta como visto, não a fila guardada.
    if (!carregando && !atualizando && !erro) marcarComoVistos(pedidos.map((p) => p.id))
  }, [pedidos, carregando, atualizando, erro, marcarComoVistos])

  function encerrarFlash(id: string) {
    setPiscando((atual) => new Set([...atual].filter((i) => i !== id)))
  }

  const visiveis = useMemo(() => {
    const emOrdem = ordenarFila(pedidos).filter(FILTROS[filtro].filtrar)
    const termo = busca.trim().toLowerCase()
    if (!termo) return emOrdem
    return emOrdem.filter(
      (p) =>
        p.cliente.toLowerCase().includes(termo) ||
        p.numero.toLowerCase().includes(termo) ||
        p.produto.toLowerCase().includes(termo),
    )
  }, [pedidos, busca, filtro])

  // O próximo a produzir é o mais urgente que ainda não está pronto, com ou sem filtro na tela.
  const proximoId = useMemo(() => pedidos.filter((p) => p.status !== 'PRONTO').sort(porPrazo)[0]?.id, [pedidos])

  // No computador, sem pedido escolhido, a ficha mostra o primeiro da lista.
  const ativoId = abertoId ?? visiveis[0]?.id

  function atualizar(mudancas: Record<string, string>, substituir = true, naHora = false) {
    const novo = new URLSearchParams(params)
    for (const [chave, valor] of Object.entries(mudancas)) {
      if (valor) novo.set(chave, valor)
      else novo.delete(chave)
    }
    setParams(novo, { replace: substituir, flushSync: naHora })
  }

  function abrirPedido(id: string) {
    atualizar({ busca: '', pedido: id }, false)
    setAviso(null)
  }

  const hrefPedido = (id: string) => {
    const novo = new URLSearchParams(params)
    novo.set('pedido', id)
    return `?${novo.toString()}`
  }

  return (
    <>
      <title>Fila de produção · Painel Layne</title>
      <CabecalhoAdmin
        titulo="Fila de produção"
        subtitulo={
          temDados
            ? `${pedidos.length} ${pedidos.length === 1 ? 'pedido pago em aberto' : 'pedidos pagos em aberto'}, por status, os mais recentes primeiro.`
            : 'Pedidos pagos em aberto, por status, os mais recentes primeiro.'
        }
        // Mudar a busca ou o filtro volta para a lista (no celular, a ficha a esconde).
        busca={{ valor: busca, rotulo: 'Número, cliente ou produto', onMudar: (valor) => atualizar({ busca: valor, pedido: '' }) }}
        acoes={
          <MenuEscolha
            rotulo="Quais pedidos mostrar"
            icone="filtro"
            atual={filtro}
            opcoes={Object.entries(FILTROS).map(([k, v]) => [k as Filtro, v.rotulo])}
            onEscolher={(v) => atualizar({ status: v === 'todos' ? '' : v, pedido: '' })}
            contagem={pedidos.filter(FILTROS[filtro].filtrar).length}
          />
        }
      />

      <div className={styles.divisao} data-detalhe={abertoId ? 'aberto' : 'fechado'}>
        <ListaPedidos
          itens={visiveis.map((p) => {
            return {
              id: p.id,
              codigo: codigo(p),
              proximo: p.id === proximoId,
              lateral: <TempoDoPedido iso={p.criadoEm} />,
              cliente: p.cliente,
              status: p.status,
              apoio: `${p.produto} × ${p.quantidade} · ${ENTREGA[p.entrega]}`,
              novo: piscando.has(p.id),
              onFimDoDestaque: () => encerrarFlash(p.id),
            }
          })}
          rotulo="Pedidos na fila"
          nome="a fila"
          vazio={busca || filtro !== 'todos' ? 'Nenhum pedido encontrado.' : 'Nenhum pedido pago em aberto.'}
          ativoId={ativoId}
          carregando={carregando}
          atualizando={atualizando}
          primeiraCarga={primeiraCarga}
          erro={erro}
          temDados={temDados}
          hrefPedido={hrefPedido}
          onRecarregar={recarregar}
        />

        {ativoId ? (
          <FichaProducao
            key={ativoId}
            id={ativoId}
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

      <AvisoFlutuante aviso={aviso} />
    </>
  )
}
