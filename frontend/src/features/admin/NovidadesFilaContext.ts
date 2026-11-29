import { createContext } from 'react'

export interface EstadoNovidadesFila {
  /** Pedidos que entraram na fila e ainda não foram vistos na tela Fila de produção. */
  novos: number
  /** Ids já vistos neste aparelho. Null antes da primeira busca: nada conta como novo. */
  vistos: ReadonlySet<string> | null
  marcarComoVistos: (ids: string[]) => void
}

export const NovidadesFilaContext = createContext<EstadoNovidadesFila>({
  novos: 0,
  vistos: null,
  marcarComoVistos: () => undefined,
})
