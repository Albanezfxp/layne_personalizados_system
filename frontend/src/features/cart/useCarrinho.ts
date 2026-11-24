import { createContext, useContext } from 'react'
import type { CorProduto, Produto } from '../../types/produto'
import type { ItemCarrinho, PersonalizacaoItem } from './tipos'

/** Item com o produto e a cor já resolvidos (o que as telas usam). */
export interface LinhaCarrinho extends ItemCarrinho {
  produto: Produto
  cor: CorProduto
  totalCentavos: number
}

export interface CarrinhoValor {
  linhas: LinhaCarrinho[]
  /** Soma das unidades (contador da sacola). */
  quantidade: number
  subtotalCentavos: number
  adicionar: (
    produto: Produto,
    cor: CorProduto,
    unidades: number,
    personalizacao: PersonalizacaoItem | null,
    variacao?: string | null,
  ) => void
  alterarUnidades: (id: string, unidades: number) => void
  remover: (id: string) => void
  /** Devolve uma linha removida à mesma posição (botão "Desfazer"). */
  restaurar: (item: ItemCarrinho, posicao: number) => void
  limpar: () => void
}

export const CarrinhoContexto = createContext<CarrinhoValor | null>(null)

export function useCarrinho(): CarrinhoValor {
  const valor = useContext(CarrinhoContexto)
  if (!valor) throw new Error('useCarrinho precisa estar dentro de <CarrinhoProvider>.')
  return valor
}
