import { createContext, useContext } from 'react'
import type { CorProduto, Produto } from '../../types/produto'
import type { ItemCarrinho, PersonalizacaoItem } from './tipos'

/** Item com o produto e a cor já resolvidos (o que as telas usam). */
export interface LinhaCarrinho extends ItemCarrinho {
  produto: Produto
  cor: CorProduto
  totalCentavos: number
  /** Unidades disponíveis desta cor (null = sem controle de estoque). */
  estoque: number | null
}

export interface CarrinhoValor {
  linhas: LinhaCarrinho[]
  /** Soma das unidades (contador da sacola). */
  quantidade: number
  subtotalCentavos: number
  /** Bloqueia (sem alterar a sacola) quando a quantidade passa do estoque: devolve o motivo. */
  adicionar: (
    produto: Produto,
    cor: CorProduto,
    unidades: number,
    personalizacao: PersonalizacaoItem | null,
    variacao?: string | null,
  ) => { ok: true } | { ok: false; mensagem: string }
  /** Texto de aviso se `unidades` não cabe no estoque (já contando a sacola); null se couber. */
  verificarEstoque: (produto: Produto, cor: CorProduto, unidades: number, variacao?: string | null) => string | null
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
