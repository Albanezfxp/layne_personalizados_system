import { createContext } from 'react'
import type { VendaRecente } from './tipos'

export interface EstadoVendas {
  /** Pagamentos aprovados recentemente, do mais novo para o mais antigo. */
  vendas: VendaRecente[]
  /** Ids das vendas que já foram vistas neste aparelho. */
  lidas: ReadonlySet<string>
  marcarComoLidas: (ids: string[]) => void
}

export const VendasContext = createContext<EstadoVendas>({
  vendas: [],
  lidas: new Set(),
  marcarComoLidas: () => undefined,
})
