import { useSyncExternalStore } from 'react'

const consulta = () => window.matchMedia('(max-width: 820px)')

/** Mesma largura em que lista e ficha deixam de caber lado a lado. */
export function useCelular() {
  return useSyncExternalStore(
    (avisar) => {
      const m = consulta()
      m.addEventListener('change', avisar)
      return () => m.removeEventListener('change', avisar)
    },
    () => consulta().matches,
  )
}
