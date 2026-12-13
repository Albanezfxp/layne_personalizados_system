import { useLayoutEffect, type RefObject } from 'react'

/**
 * Limita a altura de uma lista aos primeiros `maximo` itens; o resto fica na rolagem
 * (a lista precisa de `overflow-y: auto`). Mede os itens, porque a altura deles varia.
 * `seletor` aponta os itens quando eles não são filhos diretos (ex.: linhas de uma tabela).
 */
export function useLimiteDeItens(ref: RefObject<HTMLElement | null>, maximo = 9, seletor = ':scope > *') {
  // Sem dependências: a lista muda com a busca, o filtro e o carregamento.
  useLayoutEffect(() => {
    const lista = ref.current
    if (!lista) return

    const medir = () => {
      const itens = lista.querySelectorAll(seletor)
      const ultimo = itens.length > maximo ? itens[maximo - 1] : null
      if (!ultimo) {
        lista.style.maxHeight = ''
        return
      }
      const fim = ultimo.getBoundingClientRect().bottom - lista.getBoundingClientRect().top + lista.scrollTop
      // Lista escondida (ficha aberta no celular) mede zero.
      lista.style.maxHeight = fim > 0 ? `${Math.ceil(fim + parseFloat(getComputedStyle(lista).paddingBottom))}px` : ''
    }

    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(lista)
    Array.from(lista.querySelectorAll(seletor))
      .slice(0, maximo)
      .forEach((item) => observador.observe(item))
    return () => observador.disconnect()
  })
}
