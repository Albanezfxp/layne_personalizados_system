import { useCallback, useState } from 'react'
import { api } from '../../lib/api'
import { atualizarCache, CHAVES, invalidar } from './cacheDados'
import { useDadosEmCache } from './useDadosEmCache'

export type DestaquePainel = 'MAIS_VENDIDO' | 'NOVO'

export interface VariantePainel {
  /** null enquanto o produto só existe no catálogo fixo. */
  id: string | null
  cor: { slug: string; nome: string; hex: string } | null
  opcao: string | null
  estoque: number
  ativa: boolean
}

/** Linha de `GET /products/painel`. */
export interface ProdutoPainel {
  /** null enquanto o produto só existe no catálogo fixo: salvar cria no banco (POST). */
  id: string | null
  noBanco: boolean
  nome: string
  sku: string | null
  slug: string
  artKey: string
  capacidade: string | null
  descricao: string | null
  categoria: { slug: string; nome: string } | null
  destaque: DestaquePainel | null
  /** Nome da opção além da cor ("Modelo do celular"), quando há. */
  rotuloOpcao: string | null
  precoCentavos: number
  /** Aparece na loja. */
  ativo: boolean
  /** Soma do estoque das variantes ativas. */
  estoque: number
  /** Sob demanda: sem limite de quantidade; o estoque acima é ignorado. */
  sobDemanda: boolean
  /** Unidades em pedidos pagos nos últimos 30 dias. */
  vendidos: number
  personalizavel: boolean
  /** Tem ao menos uma foto real cadastrada. */
  temFoto: boolean
  /** Tem molde (template) do editor 2D. */
  temMolde: boolean
  variantes: VariantePainel[]
  impressao: { larguraMm: number; alturaMm: number; modo: string } | null
}

interface RespostaPainel {
  produtos: ProdutoPainel[]
  categorias: Array<{ slug: string; nome: string }>
}

/** O que o formulário de edição envia (preço em centavos, estoque na ordem de `variantes`). */
export interface EdicaoProduto {
  nome: string
  precoCentavos: number
  capacidade: string | null
  descricao: string | null
  categoria: string
  destaque: DestaquePainel | null
  sobDemanda: boolean
  estoques: number[]
}

/** Chave estável da linha: o id do banco ou, antes de salvar, o SKU do catálogo fixo. */
export const chaveDe = (p: ProdutoPainel) => p.id ?? `sku-${p.sku}`

/**
 * O que falta para o produto estar completo. Personalizável precisa do molde do editor (a imagem
 * dele é o desenho do molde); produto pronto precisa de foto real. Os dois precisam de preço e estoque.
 */
export function pendenciasDe(p: ProdutoPainel): string[] {
  const faltas: string[] = []
  if (p.personalizavel && !p.temMolde) faltas.push('sem molde')
  if (!p.personalizavel && !p.temFoto) faltas.push('sem foto')
  if (p.precoCentavos <= 0) faltas.push('sem preço')
  if (!p.sobDemanda && p.estoque === 0) faltas.push('sem estoque')
  return faltas
}

/**
 * Grava a edição. Produto que ainda só existe no catálogo fixo é criado no banco (POST, com a
 * silhueta SVG, cores e molde do catálogo); o que já existe é atualizado (PATCH).
 */
export async function salvarProduto(produto: ProdutoPainel, edicao: EdicaoProduto): Promise<void> {
  const { estoques, ...campos } = edicao
  if (produto.id === null) {
    await api('/products/painel', {
      method: 'POST',
      body: JSON.stringify({
        sku: produto.sku,
        ...campos,
        variantes: produto.variantes.map((v, i) => ({ cor: v.cor?.slug ?? null, opcao: v.opcao, estoque: estoques[i] })),
      }),
    })
  } else {
    await api(`/products/painel/${produto.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ...campos,
        // Só as cores que mudaram.
        variantes: produto.variantes.flatMap((v, i) =>
          v.id && estoques[i] !== v.estoque ? [{ id: v.id, estoque: estoques[i] }] : [],
        ),
      }),
    })
  }
  invalidar(CHAVES.produtos)
}

const SEM_PRODUTOS: ProdutoPainel[] = []
const SEM_CATEGORIAS: RespostaPainel['categorias'] = []

function trocarAtivo(resposta: RespostaPainel, id: string, ativo: boolean): RespostaPainel {
  return { ...resposta, produtos: resposta.produtos.map((p) => (p.id === id ? { ...p, ativo } : p)) }
}

/**
 * Produtos do painel com estoque e vendas. A lista é atualizada sozinha quando chega um aviso
 * de venda (eventosPainel). `alternarNaLoja` muda na hora e desfaz se a API recusar.
 */
export function useProdutosPainel() {
  const { dados, buscando, erro, recarregar } = useDadosEmCache(CHAVES.produtos, () =>
    api<RespostaPainel>('/products/painel'),
  )
  const [erroVitrine, setErroVitrine] = useState<string | null>(null)
  const temDados = dados !== undefined

  const alternarNaLoja = useCallback(async (produto: ProdutoPainel) => {
    const { id } = produto
    if (id === null) return
    const ativo = !produto.ativo
    setErroVitrine(null)
    atualizarCache<RespostaPainel>(CHAVES.produtos, (r) => trocarAtivo(r, id, ativo))
    try {
      await api(`/products/${id}`, { method: 'PATCH', body: JSON.stringify({ active: ativo }) })
    } catch {
      atualizarCache<RespostaPainel>(CHAVES.produtos, (r) => trocarAtivo(r, id, !ativo))
      setErroVitrine(`Não deu para ${ativo ? 'mostrar' : 'ocultar'} "${produto.nome}" na loja. Tente de novo.`)
    }
  }, [])

  return {
    produtos: dados?.produtos ?? SEM_PRODUTOS,
    categorias: dados?.categorias ?? SEM_CATEGORIAS,
    carregando: buscando && !temDados,
    atualizando: buscando && temDados,
    erro,
    temDados,
    recarregar,
    alternarNaLoja,
    erroVitrine,
  }
}
