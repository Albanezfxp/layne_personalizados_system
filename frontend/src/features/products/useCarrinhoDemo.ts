import { useCallback, useEffect, useRef, useState } from 'react'
import type { CorProduto, Produto } from '../../types/produto'
import { nomeCompleto } from './catalogo'

export interface Aviso {
  id: number
  texto: string
}

/**
 * Carrinho de demonstração (só contador + aviso na tela).
 * O carrinho real, o checkout e o editor 2D ficam para as próximas etapas.
 */
export function useCarrinhoDemo() {
  const [quantidade, setQuantidade] = useState(0)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const proximoId = useRef(0)

  useEffect(() => {
    if (!aviso) return
    const timer = window.setTimeout(() => setAviso(null), 3500)
    return () => window.clearTimeout(timer)
  }, [aviso])

  const avisar = useCallback((texto: string) => {
    proximoId.current += 1
    setAviso({ id: proximoId.current, texto })
  }, [])

  function adicionarAoCarrinho(produto: Produto, cor?: CorProduto) {
    setQuantidade((q) => q + 1)
    const detalheCor = cor && produto.cores.length > 1 ? ` (${cor.nome.toLowerCase()})` : ''
    avisar(`${nomeCompleto(produto)}${detalheCor} foi para o carrinho.`)
  }

  function personalizar(produto: Produto, texto?: string) {
    const comTexto = texto?.trim() ? ` com “${texto.trim()}”` : ''
    avisar(`Editor 2D em breve: ${nomeCompleto(produto)}${comTexto}.`)
  }

  function abrirCarrinho() {
    if (quantidade === 0) {
      avisar('Seu carrinho está vazio.')
      return
    }
    const itens = quantidade === 1 ? '1 item' : `${quantidade} itens`
    avisar(`Seu carrinho tem ${itens}. A página do carrinho vem na próxima etapa.`)
  }

  return { quantidade, aviso, adicionarAoCarrinho, personalizar, abrirCarrinho }
}
