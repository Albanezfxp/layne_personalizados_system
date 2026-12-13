import { createContext } from 'react'
import type { Alerta } from './tipos'

/** Entrega ao sino da barra do painel as pendências da tela aberta. */
export const DefinirAlertasContext = createContext<(alertas: Alerta[]) => void>(() => undefined)
