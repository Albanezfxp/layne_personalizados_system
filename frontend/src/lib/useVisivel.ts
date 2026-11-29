import { useEffect, useState } from 'react'

/**
 * Diz se o elemento já apareceu na tela. Depois da primeira vez continua `true`.
 *
 * Não contam elementos com `display: none`, abaixo da dobra ou cortados por um contêiner
 * com rolagem própria: o aviso só vem quando eles são rolados para dentro da área visível.
 */
export function useVisivel() {
  const [elemento, setElemento] = useState<Element | null>(null)
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    if (visivel || !elemento) return
    const observador = new IntersectionObserver((entradas) => {
      if (entradas.some((e) => e.isIntersecting)) setVisivel(true)
    })
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [elemento, visivel])

  /** `ref` vai no elemento observado. */
  return { ref: setElemento, visivel }
}
