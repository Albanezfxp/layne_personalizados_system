import { createContext, useContext } from 'react'

export interface ValoresContextValor {
  /** O proprietário informou a senha e a autorização ainda não venceu. */
  liberado: boolean
  pedirSenha: () => void
  ocultar: () => void
}

/** Fora do provider, os valores ficam trancados. */
export const ValoresContext = createContext<ValoresContextValor>({
  liberado: false,
  pedirSenha: () => undefined,
  ocultar: () => undefined,
})

export const useValores = () => useContext(ValoresContext)
