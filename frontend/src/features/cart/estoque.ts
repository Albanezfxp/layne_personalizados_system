import type { ItemCarrinho } from './tipos'

const unidades = (n: number) => `${n} ${n === 1 ? 'unidade' : 'unidades'}`

/** Unidades da mesma cor/opção que já estão na sacola (todas as linhas, com ou sem arte). */
export function unidadesNaSacola(itens: ItemCarrinho[], produtoId: string, corId: string, variacao: string | null) {
  return itens
    .filter((i) => i.produtoId === produtoId && i.corId === corId && (i.variacao ?? null) === variacao)
    .reduce((soma, i) => soma + i.unidades, 0)
}

/**
 * Texto de quando o cliente pede mais do que existe. Diz quantas unidades ele tentou comprar e
 * quantas restam (descontando o que já está na sacola). Devolve null quando o pedido cabe no estoque.
 */
export function mensagemEstoqueInsuficiente(pedido: number, estoque: number, naSacola = 0): string | null {
  if (naSacola + pedido <= estoque) return null
  if (estoque <= 0) return 'Este item esgotou.'
  const restante = Math.max(0, estoque - naSacola)
  if (restante === 0) {
    return `Você tentou adicionar ${unidades(pedido)}, mas já tem na sacola ${naSacola === 1 ? 'a única unidade' : `as ${unidades(naSacola)}`} que temos.`
  }
  const restantes = restante === 1 ? 'restante' : 'restantes'
  const sacola = naSacola > 0 ? ` (você já tem ${naSacola} na sacola)` : ''
  return `Você tentou comprar ${unidades(pedido)}, mas só temos ${unidades(restante)} ${restantes}${sacola}.`
}
