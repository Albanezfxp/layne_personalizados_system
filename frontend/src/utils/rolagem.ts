/** Rola até o elemento respeitando quem prefere menos movimento. */
export function rolarAte(elemento: HTMLElement | null): void {
  if (!elemento) return
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  elemento.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' })
}
