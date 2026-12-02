import { useCallback, useState } from 'react'
import { api } from '../../lib/api'
import { atualizarCache, CHAVES } from './cacheDados'
import { useDadosEmCache } from './useDadosEmCache'

/** Linha de `GET /products/painel`. */
export interface ProdutoPainel {
  id: string
  nome: string
  sku: string | null
  slug: string
  artKey: string
  capacidade: string | null
  precoCentavos: number
  /** Aparece na loja. */
  ativo: boolean
  /** Soma do estoque das variantes ativas. */
  estoque: number
  /** Unidades em pedidos pagos nos últimos 30 dias. */
  vendidos: number
}

const SEM_PRODUTOS: ProdutoPainel[] = []

function trocarAtivo(lista: ProdutoPainel[], id: string, ativo: boolean) {
  return lista.map((p) => (p.id === id ? { ...p, ativo } : p))
}

/**
 * Produtos do painel com estoque e vendas. A lista é atualizada sozinha quando chega um aviso
 * de venda (eventosPainel). `alternarNaLoja` muda na hora e desfaz se a API recusar.
 */
export function useProdutosPainel() {
  const { dados, buscando, erro, recarregar } = useDadosEmCache(CHAVES.produtos, () =>
    api<ProdutoPainel[]>('/products/painel'),
  )
  const [erroVitrine, setErroVitrine] = useState<string | null>(null)
  const temDados = dados !== undefined

  const alternarNaLoja = useCallback(async (produto: ProdutoPainel) => {
    const ativo = !produto.ativo
    setErroVitrine(null)
    atualizarCache<ProdutoPainel[]>(CHAVES.produtos, (l) => trocarAtivo(l, produto.id, ativo))
    try {
      await api(`/products/${produto.id}`, { method: 'PATCH', body: JSON.stringify({ active: ativo }) })
    } catch {
      atualizarCache<ProdutoPainel[]>(CHAVES.produtos, (l) => trocarAtivo(l, produto.id, !ativo))
      setErroVitrine(`Não deu para ${ativo ? 'mostrar' : 'ocultar'} "${produto.nome}" na loja. Tente de novo.`)
    }
  }, [])

  return {
    produtos: dados ?? SEM_PRODUTOS,
    carregando: buscando && !temDados,
    atualizando: buscando && temDados,
    erro,
    temDados,
    recarregar,
    alternarNaLoja,
    erroVitrine,
  }
}
