import type { CorProduto, Produto, TipoArte } from '../../types/produto'
import type { ItemPedido } from '../orders/tipos'
import { nomeCompleto } from '../products/catalogo'
import { CORES, TODOS_PRODUTOS } from '../products/mock/produtos'

/*
 * Silhueta pelo nome, para pedidos de produtos renomeados ou retirados do catálogo
 * (ex.: "Caneca de porcelana 325 ml"). A ordem importa: o mais específico vem primeiro.
 */
const SILHUETAS: Array<[RegExp, TipoArte]> = [
  [/caneca.*chope/i, 'caneca-chope'],
  [/caneca.*m[aá]gica/i, 'caneca-magica'],
  [/^caneca/i, 'caneca'],
  [/x[ií]cara.*ch[aá]/i, 'xicara-cha'],
  [/^x[ií]cara/i, 'xicara'],
  [/copo.*t[eé]rmico/i, 'copo-termico'],
  [/copo.*twister/i, 'copo-twister'],
  [/^copo/i, 'copo-long'],
  [/^ta[cç]a/i, 'taca'],
  [/^squeeze/i, 'squeeze'],
  [/^garrafa/i, 'garrafa'],
  [/^azulejo/i, 'azulejo'],
  [/^caixa/i, 'caixa'],
  [/^carregador.*indu[cç][aã]o/i, 'carregador-inducao'],
  [/^carregador/i, 'carregador'],
  [/^capinha/i, 'capinha'],
]

type ProdutoDoItem = { produto: Produto; cor: CorProduto } | null

/** Uma resposta por nome + variação: quem chama recebe sempre os mesmos objetos (memorização). */
const memoria = new Map<string, ProdutoDoItem>()

/**
 * Produto e cor de um item do pedido, para mostrar a imagem dele. O item só guarda o nome e a
 * variação como texto ("Rosa / Sem cabo"), então o casamento é por eles. Se o nome não está no
 * catálogo, usa a silhueta do tipo; null quando nem o tipo dá para reconhecer.
 */
export function produtoDoItem(item: Pick<ItemPedido, 'productName' | 'variantName'>): ProdutoDoItem {
  const chave = JSON.stringify([item.productName, item.variantName])
  let achado = memoria.get(chave)
  if (achado === undefined) {
    achado = procurar(item)
    memoria.set(chave, achado)
  }
  return achado
}

function procurar(item: Pick<ItemPedido, 'productName' | 'variantName'>): ProdutoDoItem {
  const nomeCor = item.variantName?.split(' / ')[0]
  const doCatalogo = TODOS_PRODUTOS.find((p) => nomeCompleto(p) === item.productName)
  if (doCatalogo) {
    return { produto: doCatalogo, cor: doCatalogo.cores.find((c) => c.nome === nomeCor) ?? doCatalogo.cores[0] }
  }

  const arte = SILHUETAS.find(([padrao]) => padrao.test(item.productName))?.[1]
  if (!arte) return null
  const cor = Object.values<CorProduto>(CORES).find((c) => c.nome === nomeCor) ?? CORES.branco
  return { produto: pecaGenerica(item.productName, arte, cor), cor }
}

/** Só a silhueta, para um produto que não está mais no catálogo (`sku` vazio). */
export function pecaGenerica(nome: string, arte: TipoArte, cor: CorProduto): Produto {
  // `personalizavel: true` faz a ImagemProduto desenhar só a peça, sem o cenário de foto.
  return {
    id: nome,
    sku: '',
    nome,
    categoria: 'canecas',
    precoCentavos: 0,
    descricao: '',
    cores: [cor],
    arte,
    personalizavel: true,
  }
}
