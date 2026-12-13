import { useEffect } from 'react'

const celular = () => window.matchMedia('(max-width: 820px)').matches

/**
 * Ref para o título de uma ficha: no celular a ficha troca de lugar com a lista, então o foco
 * do teclado precisa ir junto. No computador (lista e ficha lado a lado) o foco fica onde está.
 * Cobre a ficha que termina de carregar depois de aberta.
 */
export function focarNoCelular(titulo: HTMLElement | null) {
  if (titulo && celular() && titulo.offsetParent !== null) titulo.focus()
}

/** Tenta focar a cada quadro até o elemento existir e estar visível (no máximo ~1 s). */
function focarQuandoVisivel(seletor: string, tentativas = 60) {
  const alvo = document.querySelector<HTMLElement>(seletor)
  alvo?.focus()
  if (document.activeElement !== alvo || !alvo) {
    if (tentativas > 0) requestAnimationFrame(() => focarQuandoVisivel(seletor, tentativas - 1))
  }
}

/**
 * No celular, leva o foco ao título da ficha ao abrir um pedido e o devolve ao item da lista
 * ao fechar. `abertoId` é o pedido aberto na URL.
 */
export function useFocoDaFicha(abertoId: string | null) {
  useEffect(() => {
    if (!abertoId || !celular()) return
    focarQuandoVisivel('article h2[tabindex="-1"]')
    return () => {
      if (celular()) focarQuandoVisivel(`a[href*="pedido=${CSS.escape(abertoId)}"]`)
    }
  }, [abertoId])
}
