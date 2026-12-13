import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { estoqueDe, useCatalogoVivo } from '../products/catalogoVivo'
import { mensagemEstoqueInsuficiente, unidadesNaSacola } from './estoque'
import { UNIDADES_MAX, type ItemCarrinho } from './tipos'
import { CarrinhoContexto, type CarrinhoValor, type LinhaCarrinho } from './useCarrinho'

const CHAVE = 'layne:carrinho:v1'

function ler(): ItemCarrinho[] {
  try {
    const bruto = window.localStorage.getItem(CHAVE)
    const lista: unknown = bruto ? JSON.parse(bruto) : []
    return Array.isArray(lista) ? (lista as ItemCarrinho[]).filter((i) => i && typeof i.produtoId === 'string') : []
  } catch {
    return []
  }
}

function gravar(itens: ItemCarrinho[]) {
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(itens))
  } catch {
    // Modo privado ou cota cheia: o carrinho segue funcionando só na memória.
  }
}

function novoId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function limitar(unidades: number) {
  return Math.min(UNIDADES_MAX, Math.max(1, Math.round(unidades)))
}

export function CarrinhoProvider({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<ItemCarrinho[]>(ler)
  const { produtos } = useCatalogoVivo()

  useEffect(() => gravar(itens), [itens])

  // Mantém abas abertas em sincronia (adicionou na outra aba, aparece aqui).
  useEffect(() => {
    const aoMudar = (e: StorageEvent) => {
      if (e.key === CHAVE) setItens(ler())
    }
    window.addEventListener('storage', aoMudar)
    return () => window.removeEventListener('storage', aoMudar)
  }, [])

  const verificarEstoque = useCallback<CarrinhoValor['verificarEstoque']>(
    (produto, cor, unidades, variacao = null) => {
      const estoque = estoqueDe(produto, cor.id, variacao)
      if (estoque === null) return null
      return mensagemEstoqueInsuficiente(unidades, estoque, unidadesNaSacola(itens, produto.id, cor.id, variacao))
    },
    [itens],
  )

  const adicionar = useCallback<CarrinhoValor['adicionar']>((produto, cor, unidades, personalizacao, variacao = null) => {
    // Passou do estoque (já contando o que está na sacola): não adiciona nada e explica o motivo.
    const mensagem = verificarEstoque(produto, cor, unidades, variacao)
    if (mensagem) return { ok: false, mensagem }
    const maximo = Math.min(UNIDADES_MAX, estoqueDe(produto, cor.id, variacao) ?? UNIDADES_MAX)
    setItens((atual) => {
      // Sem arte, o mesmo produto/cor/variação só soma unidades; com arte, cada uma é uma linha própria.
      if (!personalizacao) {
        const igual = atual.find(
          (i) =>
            i.produtoId === produto.id &&
            i.corId === cor.id &&
            (i.variacao ?? null) === variacao &&
            !i.personalizacao,
        )
        if (igual)
          return atual.map((i) =>
            i === igual ? { ...i, unidades: Math.min(maximo, limitar(i.unidades + unidades)) } : i,
          )
      }
      const item: ItemCarrinho = {
        id: novoId(),
        produtoId: produto.id,
        corId: cor.id,
        unidades: Math.min(maximo, limitar(unidades)),
        variacao,
        personalizacao,
        adicionadoEm: Date.now(),
      }
      return [...atual, item]
    })
    return { ok: true }
  }, [verificarEstoque])

  const alterarUnidades = useCallback(
    (id: string, unidades: number) => {
      setItens((atual) =>
        atual.map((i) => {
          if (i.id !== id) return i
          const produto = produtos.find((p) => p.id === i.produtoId)
          const estoque = produto ? estoqueDe(produto, i.corId, i.variacao) : null
          return { ...i, unidades: Math.min(estoque ?? UNIDADES_MAX, limitar(unidades)) }
        }),
      )
    },
    [produtos],
  )

  const remover = useCallback((id: string) => {
    setItens((atual) => atual.filter((i) => i.id !== id))
  }, [])

  const restaurar = useCallback((item: ItemCarrinho, posicao: number) => {
    setItens((atual) => {
      if (atual.some((i) => i.id === item.id)) return atual
      const copia = [...atual]
      copia.splice(Math.min(posicao, copia.length), 0, item)
      return copia
    })
  }, [])

  const limpar = useCallback(() => setItens([]), [])

  const valor = useMemo<CarrinhoValor>(() => {
    const linhas: LinhaCarrinho[] = []
    for (const item of itens) {
      const produto = produtos.find((p) => p.id === item.produtoId)
      if (!produto) continue // produto saiu do catálogo
      const cor = produto.cores.find((c) => c.id === item.corId) ?? produto.cores[0]
      linhas.push({
        ...item,
        produto,
        cor,
        totalCentavos: produto.precoCentavos * item.unidades,
        estoque: estoqueDe(produto, cor.id, item.variacao),
      })
    }
    return {
      linhas,
      quantidade: linhas.reduce((soma, l) => soma + l.unidades, 0),
      subtotalCentavos: linhas.reduce((soma, l) => soma + l.totalCentavos, 0),
      adicionar,
      verificarEstoque,
      alterarUnidades,
      remover,
      restaurar,
      limpar,
    }
  }, [itens, produtos, adicionar, verificarEstoque, alterarUnidades, remover, restaurar, limpar])

  return <CarrinhoContexto.Provider value={valor}>{children}</CarrinhoContexto.Provider>
}
